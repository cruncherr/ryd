import {
  AmbientLight,
  BufferAttribute,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MirroredRepeatWrapping,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { axisMap, type Model3D, type Size3D } from './index'

/** UV w plikach to metry podzielone przez tę liczbę (patrz `tools/meble3d/silnik.py`). */
const UV_SCALE = 8
const FABRICS = new Set(['velvet', 'boucle', 'weave', 'chenille', 'cord', 'len', 'print'])
/** Ile centymetrów prawdziwej tkaniny pokazuje jedna próbka. */
const TILE: Record<string, number> = { velvet: 0.12, boucle: 0.08, weave: 0.09, chenille: 0.11, cord: 0.12, len: 0.08, print: 0.12 }

export type Upholstery = { color: string; imageUrl?: string | null }
type Source = { mesh: Mesh<BufferGeometry, Material>; position: Float32Array; normal: Float32Array; name: string }

/** Drobna faktura rysowana na miejscu: bez niej jednolity kolor wygląda jak plastik. */
function grain(kind: string): CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')
  if (context) {
    const image = context.createImageData(size, size)
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const blobs = Array.from({ length: 420 }, () => [random() * size, random() * size, 5 + random() * 5] as const)
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let value = 200 + random() * 40
        if (kind === 'weave' || kind === 'chenille' || kind === 'len') value = 185 + 40 * Math.sin((x * Math.PI) / 4) * Math.sin((y * Math.PI) / 4) + random() * 30
        if (kind === 'cord') value = 120 + 125 * Math.pow(Math.abs(Math.sin((x * Math.PI * 11) / size)), 0.6)
        const index = (y * size + x) * 4
        image.data[index] = image.data[index + 1] = image.data[index + 2] = value
        image.data[index + 3] = 255
      }
    }
    context.putImageData(image, 0, 0)
    if (kind === 'boucle') {
      context.fillStyle = '#8a8a8a'
      context.fillRect(0, 0, size, size)
      for (const [x, y, radius] of blobs) {
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
        gradient.addColorStop(0, '#fff')
        gradient.addColorStop(1, 'rgba(120,120,120,0)')
        context.fillStyle = gradient
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      }
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** Miękka plama pod meblem: cień kontaktowy, który trzyma go na podłodze. */
function contactTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.filter = 'blur(12px)'
    context.fillStyle = 'rgba(30,26,22,0.55)'
    context.fillRect(26, 26, 76, 76)
  }
  return new CanvasTexture(canvas)
}

/** Podgląd mebla w przeglądarce. Rysuje tylko wtedy, gdy coś się zmieni, więc nie grzeje telefonu. */
export class FurnitureScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(26, 4 / 3, 0.1, 60)
  private readonly controls: OrbitControls
  private readonly furniture = new Group()
  private readonly key = new DirectionalLight('#fff4e6', 2.3)
  private readonly contact: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly loader = new GLTFLoader()
  private readonly textures = new TextureLoader()
  private readonly materials = new Map<string, MeshStandardMaterial>()
  private readonly grains = new Map<string, CanvasTexture>()
  private readonly observer: ResizeObserver
  private sources: Source[] = []
  private size: Size3D
  private upholstery: Upholstery | null = null
  private swatch: Texture | null = null
  private frame = 0
  private ticket = 0
  private disposed = false

  constructor(
    private readonly container: HTMLElement,
    private readonly model: Model3D,
    size: Size3D,
  ) {
    this.size = size
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    const canvas = this.renderer.domElement
    canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none'
    canvas.setAttribute('aria-hidden', 'true')
    container.append(canvas)

    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.shadow.radius = 9
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.02
    const fill = new DirectionalLight('#eef4ff', 0.8)
    fill.position.set(4, 2.6, 3.4)
    const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.16 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.contact = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, opacity: 0.8 }))
    this.contact.rotation.x = -Math.PI / 2
    this.contact.position.y = 0.002
    this.scene.add(this.furniture, this.key, this.key.target, fill, new HemisphereLight('#ffffff', '#d9cfc2', 1.25), new AmbientLight('#ffffff', 0.35), floor, this.contact)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.enableDamping = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.controls.dampingFactor = 0.09
    this.controls.minPolarAngle = 0.55
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02
    this.controls.addEventListener('change', this.requestRender)
    // Przesuwanie palcem w pionie dalej przewija stronę, w poziomie obraca mebel.
    canvas.style.touchAction = 'pan-y'

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(container)
    this.resize()
  }

  /** Wczytuje ustawienie mebla. Zwraca `false`, gdy w międzyczasie wybrano inne. */
  async show(state: number): Promise<boolean> {
    const ticket = (this.ticket += 1)
    const file = this.model.states[state]?.file ?? this.model.states[0]?.file
    const gltf = await this.loader.loadAsync(`/modele/${file}.glb`)
    if (ticket !== this.ticket || this.disposed) return false
    const first = this.sources.length === 0
    for (const { mesh } of this.sources) mesh.geometry.dispose()
    this.furniture.clear()
    this.sources = []
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      const mesh = node as Mesh<BufferGeometry, Material>
      const from = mesh.geometry.getAttribute('position')
      const turn = mesh.geometry.getAttribute('normal')
      const position = new Float32Array(from.count * 3)
      const normal = new Float32Array(from.count * 3)
      const point = new Vector3()
      for (let index = 0; index < from.count; index += 1) {
        point.fromBufferAttribute(from, index).applyMatrix4(mesh.matrixWorld).toArray(position, index * 3)
        point.fromBufferAttribute(turn, index).toArray(normal, index * 3)
      }
      const geometry = mesh.geometry.clone()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
      geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
      const name = mesh.material.name
      const copy = new Mesh<BufferGeometry, Material>(geometry, this.material(name))
      copy.name = name
      copy.castShadow = copy.receiveShadow = true
      this.furniture.add(copy)
      this.sources.push({ mesh: copy, position, normal, name })
    })
    this.fit()
    if (first) this.frameFurniture()
    this.requestRender()
    return true
  }

  setSize(size: Size3D) {
    this.size = size
    this.fit()
    this.requestRender()
  }

  /** Tkanina całego mebla. Zdjęcie próbki kładzie się w prawdziwej skali. */
  setUpholstery(value: Upholstery | null) {
    if (value?.color === this.upholstery?.color && value?.imageUrl === this.upholstery?.imageUrl) return
    this.upholstery = value
    this.swatch?.dispose()
    this.swatch = null
    this.paint()
    const url = value?.imageUrl
    if (!url) return
    this.textures.load(url, (texture) => {
      if (this.disposed || this.upholstery?.imageUrl !== url) return texture.dispose()
      texture.colorSpace = SRGBColorSpace
      texture.wrapS = texture.wrapT = MirroredRepeatWrapping
      texture.anisotropy = 8
      this.swatch = texture
      this.paint()
    })
  }

  turn(degrees: number) {
    const angle = this.controls.getAzimuthalAngle() + (degrees * Math.PI) / 180
    this.place(angle, this.controls.getPolarAngle(), this.camera.position.distanceTo(this.controls.target))
  }

  zoom(factor: number) {
    const distance = this.camera.position.distanceTo(this.controls.target) * factor
    this.place(this.controls.getAzimuthalAngle(), this.controls.getPolarAngle(), Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, distance)))
  }

  /** Plik GLB z bieżącym rozmiarem i kolorem: otworzy go każdy program do grafiki 3D i telefon. */
  async download(name: string): Promise<void> {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
    const data = await new GLTFExporter().parseAsync(this.furniture, { binary: true })
    const url = URL.createObjectURL(new Blob([data as ArrayBuffer], { type: 'model/gltf-binary' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}.glb`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.controls.dispose()
    for (const { mesh } of this.sources) mesh.geometry.dispose()
    for (const material of this.materials.values()) material.dispose()
    for (const texture of this.grains.values()) texture.dispose()
    this.swatch?.dispose()
    this.contact.material.map?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private readonly requestRender = () => {
    if (this.frame || this.disposed) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      // Dopóki ruch po puszczeniu palca wygasa, `update` sam zgłasza zmianę i prosi o kolejną klatkę.
      this.controls.update()
      this.renderer.render(this.scene, this.camera)
    })
  }

  private resize() {
    const { clientWidth, clientHeight } = this.container
    if (clientWidth === 0 || clientHeight === 0) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    this.requestRender()
  }

  private material(name: string): MeshStandardMaterial {
    const ready = this.materials.get(name)
    if (ready) return ready
    const { kind, color } = this.model.materials[name] ?? { kind: 'gladki', color: '#8d8a84' }
    let material: MeshStandardMaterial
    if (FABRICS.has(kind)) {
      const velvet = kind === 'velvet' || kind === 'cord' || kind === 'print'
      material = new MeshPhysicalMaterial({ roughness: velvet ? 0.82 : 0.95, sheen: velvet ? 0.36 : 0.16, sheenRoughness: 0.38 })
    } else {
      material = new MeshStandardMaterial({ roughness: kind === 'metal' ? 0.42 : 0.55, metalness: kind === 'metal' ? 0.35 : 0 })
    }
    material.name = name
    this.materials.set(name, material)
    this.dress(name, material, kind, color)
    return material
  }

  private dress(name: string, material: MeshStandardMaterial, kind: string, original: string) {
    const main = name === 'F' ? this.upholstery : null
    const color = main?.color ?? original
    if (!FABRICS.has(kind)) {
      material.color.set(color)
      return
    }
    const swatch = main ? this.swatch : null
    const texture = swatch ?? this.grainOf(kind)
    texture.repeat.setScalar(UV_SCALE / (TILE[kind] ?? 0.1))
    texture.needsUpdate = true
    material.map = texture
    material.bumpMap = texture
    material.bumpScale = kind === 'velvet' ? 0.25 : kind === 'cord' || kind === 'boucle' ? 2.4 : 0.9
    // Zdjęcie próbki ma już swój kolor; narysowana faktura go dostaje.
    material.color.set(swatch ? '#ffffff' : color)
    if (material instanceof MeshPhysicalMaterial) material.sheenColor = new Color(color).lerp(new Color('#ffffff'), 0.14)
    material.needsUpdate = true
  }

  private grainOf(kind: string): CanvasTexture {
    const texture = this.grains.get(kind) ?? grain(kind)
    this.grains.set(kind, texture)
    return texture
  }

  private paint() {
    for (const [name, material] of this.materials) {
      const { kind, color } = this.model.materials[name] ?? { kind: 'gladki', color: '#8d8a84' }
      this.dress(name, material, kind, color)
    }
    this.requestRender()
  }

  /** Dopasowuje kształt do wymiarów w centymetrach i stawia mebel na środku. */
  private fit() {
    const [low, high] = this.model.box
    const [sizeX, sizeY, sizeZ] = this.model.size
    const { stretch } = this.model
    const { width, depth, height } = this.size
    const x = axisMap([low[0], high[0]], stretch[0], (high[0] - low[0]) * (width / sizeX))
    const y = axisMap([low[1], high[1]], stretch[1], (high[1] - low[1]) * (depth / sizeY))
    const z = axisMap([low[2], high[2]], stretch[2], (high[2] - low[2]) * (height / sizeZ))
    const middleX = (x.at(low[0]) + x.at(high[0])) / 2
    const middleY = (y.at(low[1]) + y.at(high[1])) / 2
    const point = new Vector3()
    for (const { mesh, position, normal } of this.sources) {
      const to = mesh.geometry.getAttribute('position') as BufferAttribute
      const turn = mesh.geometry.getAttribute('normal') as BufferAttribute
      for (let index = 0; index < position.length; index += 3) {
        const [px = 0, py = 0, pz = 0] = [position[index], position[index + 1], position[index + 2]]
        to.setXYZ(index / 3, x.at(px) - middleX, z.at(py), middleY - y.at(-pz))
        point.set((normal[index] ?? 0) / x.slope(px), (normal[index + 1] ?? 0) / z.slope(py), (normal[index + 2] ?? 0) / y.slope(-pz)).normalize()
        turn.setXYZ(index / 3, point.x, point.y, point.z)
      }
      to.needsUpdate = turn.needsUpdate = true
      mesh.geometry.computeBoundingSphere()
      mesh.geometry.computeBoundingBox()
    }
    const w = x.at(high[0]) - x.at(low[0])
    const d = y.at(high[1]) - y.at(low[1])
    const h = z.at(high[2]) - z.at(low[2])
    this.contact.scale.set(w * 1.6, d * 1.6, 1)
    this.controls.target.set(0, h * 0.46, 0)
    const reach = Math.max(w, d, h)
    this.key.position.set(-reach * 1.1, reach * 1.35, reach * 0.9)
    const shadow = this.key.shadow.camera
    shadow.left = shadow.bottom = -reach
    shadow.right = shadow.top = reach
    shadow.far = reach * 5
    shadow.updateProjectionMatrix()
  }

  /** Ustawia kamerę tak, żeby cały mebel zmieścił się w kadrze. */
  private frameFurniture() {
    const [low, high] = this.model.box
    const reach = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2
    const vertical = (this.camera.fov * Math.PI) / 360
    const horizontal = Math.atan(Math.tan(vertical) * this.camera.aspect)
    const wide = Math.max(high[0] - low[0], high[1] - low[1]) / 2
    const distance = Math.max((wide * 1.12) / Math.tan(horizontal), ((high[2] - low[2]) * 0.8) / Math.tan(vertical)) + reach * 0.45
    this.controls.minDistance = distance * 0.45
    this.controls.maxDistance = distance * 1.6
    this.place((this.model.azimuth * Math.PI) / 180, Math.PI / 2 - 0.26, distance)
  }

  private place(azimuth: number, polar: number, distance: number) {
    this.camera.position.setFromSphericalCoords(distance, Math.min(this.controls.maxPolarAngle, polar), azimuth).add(this.controls.target)
    this.camera.lookAt(this.controls.target)
    this.controls.update()
    this.requestRender()
  }
}

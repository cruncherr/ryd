/** Adres prywatnego zdjęcia; otwiera się tylko zalogowanemu właścicielowi. */
export const photoUrl = (projectId: number, photoId: number): string => `/praca/projekty/${projectId}/zdjecia-pliki/${photoId}`

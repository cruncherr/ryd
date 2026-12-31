/** Dni pracy nie należą do wersji próbnej; ich przyciski nigdy się tu nie pokazują. */
const off = async () => ({ ok: false as const, message: 'Niedostępne w wersji próbnej.' })
export { off as addEntry, off as addExtra, off as approveDay, off as removeExtra, off as returnDay, off as saveDetails, off as setEntryQuantity, off as setExtraAmount, off as submitDay, off as withdrawDay }

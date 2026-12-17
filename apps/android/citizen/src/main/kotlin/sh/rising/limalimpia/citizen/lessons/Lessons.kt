package sh.rising.limalimpia.citizen.lessons

enum class WasteType(val label: String) {
  GENERAL("Basura general"),
  RECYCLABLE("Reciclables"),
  ORGANIC("Orgánicos"),
  HAZARDOUS("Peligrosos"),
}

/** One item to sort. [tip] is shown after the answer, right or wrong. */
data class Lesson(val item: String, val answer: WasteType, val tip: String)

val lessons = listOf(
  Lesson("Botella de plástico", WasteType.RECYCLABLE, "Enjuágala y aplástala antes de separarla."),
  Lesson("Cáscara de plátano", WasteType.ORGANIC, "Las cáscaras de frutas y verduras sirven para hacer compost."),
  Lesson("Pila usada", WasteType.HAZARDOUS, "Las pilas contaminan el suelo y el agua. Llévalas a un punto de acopio."),
  Lesson("Periódico", WasteType.RECYCLABLE, "El papel seco y limpio se recicla. Si está mojado o con grasa, va a la basura general."),
  Lesson("Restos de comida", WasteType.ORGANIC, "Sepáralos de bolsas y envolturas antes de botarlos."),
  Lesson("Lata de aluminio", WasteType.RECYCLABLE, "El aluminio se recicla una y otra vez sin perder calidad."),
  Lesson("Envase de medicamentos", WasteType.HAZARDOUS, "Llévalo a una farmacia o a un punto de acopio que reciba medicamentos."),
  Lesson("Cartón", WasteType.RECYCLABLE, "Desármalo y guárdalo seco para que se pueda reciclar."),
)

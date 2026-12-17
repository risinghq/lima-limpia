package sh.rising.limalimpia.citizen.lessons

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.citizenApp

data class Round(
  val order: List<Lesson>,
  val index: Int = 0,
  /** The option the citizen picked for the current item, null until they answer. */
  val chosen: WasteType? = null,
  val score: Int = 0,
  /** Set once the round is recorded; the results screen shows it. */
  val result: QuizProgress? = null,
) {
  val lesson: Lesson get() = order[index]
  val isLast: Boolean get() = index == order.lastIndex
}

class LessonsViewModel(app: Application) : AndroidViewModel(app) {
  private val store = app.citizenApp.quizProgress
  private val _round = MutableStateFlow(newRound())
  val round = _round.asStateFlow()

  fun answer(type: WasteType) = _round.update {
    if (it.chosen != null) it else it.copy(chosen = type, score = it.score + if (type == it.lesson.answer) 1 else 0)
  }

  fun next() {
    val current = _round.value
    if (current.chosen == null || current.result != null || recording) return
    if (!current.isLast) {
      _round.value = current.copy(index = current.index + 1, chosen = null)
      return
    }
    recording = true
    viewModelScope.launch {
      val progress = store.recordRound(current.score, current.order.size)
      _round.update { it.copy(result = progress) }
      recording = false
    }
  }

  fun restart() {
    _round.value = newRound()
  }

  // A second tap on the last "Siguiente" before the store answers would count the round twice.
  private var recording = false

  private fun newRound() = Round(order = lessons.shuffled())
}

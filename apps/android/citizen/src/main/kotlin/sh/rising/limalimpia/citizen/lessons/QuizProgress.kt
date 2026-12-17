package sh.rising.limalimpia.citizen.lessons

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

/** The citizen's quiz record. It stays on the phone and needs no account. */
data class QuizProgress(
  val streak: Int = 0,
  val answered: Int = 0,
  val correct: Int = 0,
  val lastPlayed: LocalDate? = null,
) {
  /** Whole percent of right answers, or null before the first round. */
  val accuracy: Int?
    get() = if (answered == 0) null else correct * 100 / answered

  /**
   * Adds a finished round played on [today], in the phone's own time zone. The
   * streak counts consecutive days: a second round the same day keeps it, a
   * round the next day adds one, and a skipped day starts it over.
   */
  fun afterRound(score: Int, questions: Int, today: LocalDate): QuizProgress {
    val streak = when (lastPlayed) {
      today -> streak
      today.minusDays(1) -> streak + 1
      else -> 1
    }
    return QuizProgress(streak, answered + questions, correct + score, today)
  }
}

private val Context.quizStore by preferencesDataStore("quiz")
private val STREAK = intPreferencesKey("streak")
private val ANSWERED = intPreferencesKey("answered")
private val CORRECT = intPreferencesKey("correct")
private val LAST_PLAYED = longPreferencesKey("last_played_epoch_day")

class QuizProgressStore(private val context: Context) {
  val progress: Flow<QuizProgress> = context.quizStore.data.map { prefs ->
    QuizProgress(
      streak = prefs[STREAK] ?: 0,
      answered = prefs[ANSWERED] ?: 0,
      correct = prefs[CORRECT] ?: 0,
      lastPlayed = prefs[LAST_PLAYED]?.let(LocalDate::ofEpochDay),
    )
  }

  suspend fun recordRound(score: Int, questions: Int, today: LocalDate = LocalDate.now()): QuizProgress {
    val next = progress.first().afterRound(score, questions, today)
    context.quizStore.edit {
      it[STREAK] = next.streak
      it[ANSWERED] = next.answered
      it[CORRECT] = next.correct
      it[LAST_PLAYED] = today.toEpochDay()
    }
    return next
  }
}

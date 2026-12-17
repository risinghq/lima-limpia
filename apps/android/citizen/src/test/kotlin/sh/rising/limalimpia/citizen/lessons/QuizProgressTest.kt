package sh.rising.limalimpia.citizen.lessons

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

class QuizProgressTest {
  private val monday = LocalDate.of(2026, 12, 14)

  @Test
  fun `the first round starts a one-day streak`() {
    val progress = QuizProgress().afterRound(score = 6, questions = 8, today = monday)

    assertEquals(QuizProgress(1, 8, 6, monday), progress)
    assertEquals(75, progress.accuracy)
  }

  @Test
  fun `a round the next day extends the streak and a second round that day keeps it`() {
    val progress = QuizProgress(3, 24, 20, monday)
      .afterRound(8, 8, monday.plusDays(1))
      .afterRound(8, 8, monday.plusDays(1))

    assertEquals(4, progress.streak)
    assertEquals(40, progress.answered)
  }

  @Test
  fun `a skipped day starts the streak over`() {
    assertEquals(1, QuizProgress(5, 40, 30, monday).afterRound(8, 8, monday.plusDays(2)).streak)
  }
}

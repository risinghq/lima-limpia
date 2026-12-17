package sh.rising.limalimpia.citizen.lessons

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import sh.rising.limalimpia.citizen.R

/** A round of the sorting quiz: one item at a time, the tip after each answer, then the score. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LessonsScreen(onClose: () -> Unit, model: LessonsViewModel = viewModel()) {
  val round by model.round.collectAsStateWithLifecycle()

  Scaffold(
    topBar = {
      TopAppBar(
        title = { Text("Aprende a reciclar") },
        navigationIcon = {
          IconButton(onClick = onClose) { Icon(painterResource(R.drawable.ic_arrow_back), contentDescription = "Volver") }
        },
      )
    },
    contentWindowInsets = WindowInsets(0),
  ) { padding ->
    Column(
      Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      val result = round.result
      if (result == null) Question(round, model::answer, model::next) else Results(round.score, round.order.size, result, model::restart, onClose)
    }
  }
}

@Composable
private fun Question(round: Round, onAnswer: (WasteType) -> Unit, onNext: () -> Unit) {
  val lesson = round.lesson
  val chosen = round.chosen
  LinearProgressIndicator(
    progress = { (round.index + if (chosen != null) 1 else 0).toFloat() / round.order.size },
    modifier = Modifier.fillMaxWidth(),
  )
  Text(
    "Pregunta ${round.index + 1} de ${round.order.size}",
    style = MaterialTheme.typography.labelLarge,
    color = MaterialTheme.colorScheme.onSurfaceVariant,
  )
  Text("¿Dónde va?", style = MaterialTheme.typography.bodyLarge)
  Text(lesson.item, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
  Spacer(Modifier.height(4.dp))
  WasteType.entries.forEach { type -> Option(type, lesson.answer, chosen, onAnswer) }
  if (chosen != null) {
    val right = chosen == lesson.answer
    Card(
      colors = CardDefaults.cardColors(
        containerColor = if (right) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.errorContainer,
      ),
    ) {
      Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          if (right) "¡Correcto!" else "Va en ${lesson.answer.label.lowercase()}",
          style = MaterialTheme.typography.titleMedium,
          color = if (right) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
        )
        Text(
          lesson.tip,
          color = if (right) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
        )
      }
    }
    Button(onClick = onNext, modifier = Modifier.fillMaxWidth()) {
      Text(if (round.isLast) "Ver resultado" else "Siguiente")
    }
  }
}

@Composable
private fun Option(type: WasteType, answer: WasteType, chosen: WasteType?, onAnswer: (WasteType) -> Unit) {
  val colors = MaterialTheme.colorScheme
  // After an answer the right option turns green and a wrong pick turns red; the rest fade.
  val (border, content) = when {
    chosen == null -> colors.outline to colors.onSurface
    type == answer -> colors.primary to colors.primary
    type == chosen -> colors.error to colors.error
    else -> colors.outlineVariant to colors.onSurfaceVariant
  }
  OutlinedButton(
    onClick = { onAnswer(type) },
    enabled = chosen == null,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(if (chosen != null && (type == answer || type == chosen)) 2.dp else 1.dp, border),
    modifier = Modifier.fillMaxWidth().height(56.dp),
  ) {
    Text(type.label, color = content, style = MaterialTheme.typography.titleMedium)
  }
}

@Composable
private fun Results(score: Int, questions: Int, progress: QuizProgress, onRestart: () -> Unit, onDone: () -> Unit) {
  Spacer(Modifier.height(24.dp))
  Text(
    "Acertaste $score de $questions",
    style = MaterialTheme.typography.headlineMedium,
    fontWeight = FontWeight.SemiBold,
    textAlign = TextAlign.Center,
    modifier = Modifier.fillMaxWidth(),
  )
  Text(
    when {
      score == questions -> "¡Perfecto! Ya sabes separar tus residuos."
      score * 2 >= questions -> "¡Bien! Repasa los consejos y vuelve a intentarlo."
      else -> "Cada ronda ayuda. Lee los consejos y vuelve a jugar."
    },
    textAlign = TextAlign.Center,
    modifier = Modifier.fillMaxWidth(),
  )
  Text(
    streakText(progress.streak),
    style = MaterialTheme.typography.titleMedium,
    color = MaterialTheme.colorScheme.primary,
    textAlign = TextAlign.Center,
    modifier = Modifier.fillMaxWidth(),
  )
  Spacer(Modifier.height(12.dp))
  Button(onClick = onRestart, modifier = Modifier.fillMaxWidth()) { Text("Volver a jugar") }
  OutlinedButton(onClick = onDone, modifier = Modifier.fillMaxWidth()) { Text("Listo") }
}

fun streakText(days: Int): String = if (days == 1) "Racha de 1 día" else "Racha de $days días"

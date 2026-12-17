package sh.rising.limalimpia.citizen

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ArrivalAlertService : FirebaseMessagingService() {
  override fun onNewToken(token: String) {
    citizenApp.arrivalAlerts.tokenChanged(token)
  }

  override fun onMessageReceived(message: RemoteMessage) {
    val notification = message.notification ?: return
    citizenApp.arrivalAlerts.show(notification.title, notification.body)
  }
}

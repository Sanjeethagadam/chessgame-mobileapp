import { Alert, Share } from 'react-native';

export function showAlert(title, message) {
  Alert.alert(title, message);
}

export function showConfirm({
  title,
  message,
  cancelLabel,
  confirmLabel,
  onConfirm,
}) {
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

export function shareText(message) {
  return Share.share({ message });
}

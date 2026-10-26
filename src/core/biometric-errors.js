export function classifyBiometricError(error) {
  switch (error?.code) {
    case 1:
      return 'unavailable'
    case 2:
    case 4:
      return 'lockout'
    case 3:
      return 'not-enrolled'
    case 10:
      return 'failed'
    case 11:
    case 15:
    case 16:
      return 'cancel'
    case 21:
      return 'legacy'
    default:
      return 'unknown'
  }
}

export const BIOMETRIC_ERROR_MESSAGES = {
  cancel: 'Биометрия не подтверждена',
  failed: 'Биометрия не подтверждена',
  unavailable: 'Биометрия недоступна — введите мастер-пароль',
  'not-enrolled': 'Биометрия не настроена — введите мастер-пароль',
  lockout: 'Слишком много попыток — введите мастер-пароль',
  legacy: 'Мастер-пароль не сохранён — введите его вручную',
  unknown: 'Биометрия не подтверждена'
}

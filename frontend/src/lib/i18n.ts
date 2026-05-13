import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import ukCommon from '@/locales/uk/common.json'
import enCommon from '@/locales/en/common.json'

i18n
  .use(initReactI18next)
  .init({
    resources: {
      uk: { common: ukCommon },
      en: { common: enCommon },
    },
    lng: 'uk',
    fallbackLng: 'uk',
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    saveMissing: true,
    missingKeyHandler: (_lngs, _ns, key) => {
      console.warn(`[i18n] Missing translation key: ${key}`)
    },
  })

export default i18n

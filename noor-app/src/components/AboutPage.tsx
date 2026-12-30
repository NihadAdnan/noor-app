import { APP_VERSION } from '../lib/appInfo';
import { digits, t, type TKey } from '../lib/i18n';
import { PageTitle } from './ui';

/* Keep this true: when the app starts to store or send something new, say it here. */
const PRIVACY: Array<{ title: TKey; text: TKey }> = [
  { title: 'On your phone', text: 'Your settings, reading place, saved surahs, ayahs, hadiths and duas, tasbih counts, Zakat amounts, your last hadith searches and what you memorize stay on this phone. Your phone’s own backup may include them. If you record your own recitation, it is checked on this phone, not saved and not sent: it is gone when you leave the lesson.' },
  { title: 'Your location', text: 'Noor uses it for prayer times, the Qibla and nearby mosques. It is never sent to our server. To find the name of your area and the mosques near you, the app sends your position to map services that work with OpenStreetMap. If you choose a city instead, your prayer times use only that city. A place you search for by name is looked up there too.' },
  { title: 'Your tracker', text: 'Without an account, what you mark in the tracker stays on this phone. If you log in, our server keeps your email address, your name if you or Google gave it, and what you mark in the tracker. Login codes are sent through the email service Brevo. “Delete my account” in the tracker removes all of this from our server.' },
  { title: 'Other services', text: 'Hadiths and tafsir come from our online library, and what you open is kept on your phone. Recitations are played from everyayah.com, and the surahs you save for offline are kept on your phone. The single words of the Memorize pages and their meanings come from quran.com. The checker for your recitation is downloaded once from huggingface.co, only if you ask for it. Directions open in Google Maps. The Barakah shop is ours and opens as its own website, with its own privacy policy. These services see your internet address when you use them.' },
  { title: 'Ads and tracking', text: 'Noor has no outside ads and no tools that follow you. It does show products from our own shop, always marked as such.' }
];

export function AboutPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="stack-md about">
      <PageTitle title={t('About and privacy')} sub={t('Version {version} • No outside ads', { version: digits(APP_VERSION) })} onBack={onBack} />
      <p className="about-lead">{t('Prayer times, Quran, hadith, duas and more, in Bangla and English.')}</p>
      <section className="card about-card">
        <h2>{t('Your privacy')}</h2>
        {PRIVACY.map(({ title, text }) => (
          <div key={title}>
            <h3>{t(title)}</h3>
            <p>{t(text)}</p>
          </div>
        ))}
      </section>
      <section className="card about-card">
        <h2>{t('Where the texts come from')}</h2>
        <p>{t('Quran: Tanzil Uthmani text, with the Sahih International (English) and Muhiuddin Khan (Bangla) translations.')}</p>
        <p>
          {t('The Quran text is from the Tanzil Project (version 1.1), copied without any change.')}{' '}
          <a href="https://tanzil.net/updates/" target="_blank" rel="noopener noreferrer">{t('Check for updates at tanzil.net')}</a>
        </p>
        <p>{t('Tafsir: Al-Mukhtasar, Abu Bakr Zakaria and Ibn Kathir, copied from quran.com and the Quranic Universal Library.')}</p>
        <p>{t('Transliteration: made by Noor from the marks of the Tanzil text, in the reading of Hafs. Every ayah was compared, sound by sound, with quranic-phonemizer and quran-transcript.')}</p>
        <p>{t('Memorize: Mishary Rashid Alafasy recites. The times of the words are by cpfair/quran-align (CC BY 4.0), adapted for Noor; the word recordings and meanings are from quran.com. The checker uses two models: quran-fastconformer-ctc-ar by mrmuminov (CC BY 4.0), built on NVIDIA’s Arabic FastConformer, and quran-recitation-align-v2 by ridloabelian (Apache 2.0).')}</p>
        <p>{t('Prayer times: worked out from the sun for the place you are in. In Bangladesh with the method of the Islamic Foundation, and for a district also with its official timetable of Sahri and Iftar.')}</p>
        <p>{t('Hadiths and duas carry their reference and grade, so you can check them yourself.')}</p>
      </section>
    </div>
  );
}

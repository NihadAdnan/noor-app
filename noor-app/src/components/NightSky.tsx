import sky from '../assets/art/today.svg';
import wideSky from '../assets/art/today-wide.svg';

/** The one picture of the app, behind Today and the language choice: a mosque at night. Drawn by scripts/page-art.
    It stands on the bottom edge of the .scene around it, so a longer text only shows more of its sky. */
export function NightSky() {
  return (
    <div className="scene-art" aria-hidden="true">
      <picture>
        <source media="(min-width: 440px)" srcSet={wideSky} />
        <img src={sky} alt="" decoding="async" />
      </picture>
    </div>
  );
}

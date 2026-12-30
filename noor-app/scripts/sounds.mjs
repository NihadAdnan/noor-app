/** Opens src/lib/transliterate.ts for the scripts: the app's own files import each other without an ending */
import { registerHooks } from 'node:module';

registerHooks({
  resolve: (name, context, next) => {
    try {
      return next(name, context);
    } catch (e) {
      if (name.startsWith('.')) return next(`${name}.ts`, context);
      throw e;
    }
  }
});
export const { LETTERS, soundsOf, spell, spellAyah } = await import('../src/lib/transliterate.ts');

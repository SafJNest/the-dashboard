import { component$ } from '@qwik.dev/core';
import { SoundRoute, soundHead } from '../../../../components/catalog/sound-route';
import { useSimilarSounds, useSoundCard, useSoundComments } from '../../../../lib/catalog-loaders';

export { useSimilarSounds, useSoundCard, useSoundComments };

export default component$(() => <SoundRoute page />);

export const head = soundHead;

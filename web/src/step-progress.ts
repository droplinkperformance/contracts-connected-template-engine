import { ref } from 'vue';
import type { Step } from './router';

/**
 * The step the current page reports as finished. Route meta only says where Renee is; a page such as the
 * approved standard knows its step is done. The shell clears it on every navigation.
 */
export const completedStep = ref<Step>(null);

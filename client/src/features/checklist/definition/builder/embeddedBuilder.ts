import { createContext, useContext } from 'react';

/**
 * True when the builder is hosted inside a dialog. The dialog body is then the only scroll
 * container, so builder parts must not add their own sticky columns or capped scroll areas.
 */
export const EmbeddedBuilderContext = createContext(false);

export const useEmbeddedBuilder = () => useContext(EmbeddedBuilderContext);

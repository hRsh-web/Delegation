import { createContext, useContext } from 'react';

// Lets a control inside the filter panel close it once the choice is made, so picking a view is two taps, not three.
export const FilterPanelCloseContext = createContext<() => void>(() => {});
export const useCloseFilterPanel = () => useContext(FilterPanelCloseContext);

/**
 * Lets code outside React (callAction) change route through the router.
 * App registers the router's navigate once; before that, a full page load.
 */
type Navigator = (path: string) => void;

let current: Navigator = (path) => window.location.assign(path);

export const setNavigator = (navigator: Navigator) => {
  current = navigator;
};
export const navigateTo = (path: string) => current(path);

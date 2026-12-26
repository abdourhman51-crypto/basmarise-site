// The same app serves two people: the owner (/crm/) and a partner who works on Jordan only (/jo/, <html data-space="jo">).
// The server decides what each one can see; this only says which screen we are.
export const JO = typeof document !== 'undefined' && document.documentElement.dataset.space === 'jo';

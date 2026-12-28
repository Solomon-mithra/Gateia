export const matchesQuery = (el: HTMLElement, value: string) => value.trim().toLowerCase().split(/\s+/)
    .every(word => el.dataset.query!.toLowerCase().includes(word));

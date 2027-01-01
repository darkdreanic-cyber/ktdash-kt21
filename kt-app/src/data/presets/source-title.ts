// How the source of a recipe is shown. The title in the recipe stays as it is: ids are made from it, and saved schemes hold a copy.
/** Guides whose page numbers are those of the edition for a tablet: 1479, 790 and 622 pages, each the size of a tablet's screen. */
const DIGITAL = ['Astra Militarum', 'Orks (2014)', 'Space Marines'].map((book) => `How to Paint Citadel Miniatures: ${book}, p`);

export const sourceTitle = (title: string): string => (DIGITAL.some((book) => title.startsWith(book)) ? `${title} (digital edition)` : title);

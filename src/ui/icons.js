// Bildzeichen im Heftstil: mit dem Stift gezeichnet, Farbe und Größe kommen vom Text daneben.
const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  dice: ['M4.2 7.4 12.3 3.2 20 7.1 19.7 16.4 12.1 21 4.4 16.8Z', 'M4.2 7.4 12 11.3 20 7.1', 'M12 11.3 12.1 21', 'M11.6 7.1l.7.1', 'M7 12.2l.2.6', 'M9.2 16.1l.2.6', 'M15.9 13.6l.2.6'],
  pen: ['M4 20.2 5.3 15.3 16.4 4.1c1.2-1 4.3 1.9 3.3 3.3L8.9 18.7Z', 'M14.3 6.3l3.4 3.3', 'M5.3 15.3l3.6 3.4'],
  menu: ['M4 6.7c5-.8 10 .5 16-.3', 'M4.2 12.3c6 .5 10-.7 15.6-.2', 'M4 17.8c4-.6 11 .4 16-.4'],
  smile: ['M12.3 3.2c5.3-.2 8.9 4 8.6 9-.3 5-4.2 8.7-9.1 8.6-5-.1-8.7-4.1-8.5-9 .2-4.7 4.2-8.5 9-8.6Z', 'M8.7 9.2l.1 1.2', 'M15.3 9.1l.1 1.2', 'M7.8 14.3c2.2 3 6.3 2.9 8.5-.2'],
  undo: ['M9.2 5.2 4.3 9.7 9.4 14', 'M4.3 9.7c7-.8 15-.6 15.5 5 .1 2.3-1.3 3.9-3.3 4.6'],
  check: ['M4.5 12.9 9.8 18.6C12 13 15 8.3 20 4.6'],
};

export function icon(name) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of PATHS[name]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

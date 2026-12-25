// A block returns HTML as text, and that text is shown in the real page. So only known tags and attributes are let through:
// no scripts, no event handlers, and nothing that loads from or sends to another address.
const TAGS = new Set(`a abbr article aside b blockquote br button caption code datalist dd details div dl dt em fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i img
input label legend li mark meter ol optgroup option p pre progress s section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul`.split(/\s+/));
const ATTRIBUTES = new Set(`accept alt autocomplete checked class cols colspan data-do data-submit datetime disabled for hidden high id label lang list low max maxlength min minlength
multiple name open optimum pattern placeholder readonly required role rows rowspan scope selected start step title type value`.split(/\s+/));
const VALUES = { href: /^#[\w-]*$/, src: /^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]*$/, style: /^width:\s*[\d.]+%;?$/ };

/** The safe part of `text`, as nodes to put into the page. */
export function clean(text) {
  const { body } = new DOMParser().parseFromString(text, 'text/html'); // inert: nothing runs or loads while it is checked
  for (const node of [...body.querySelectorAll('*')]) {
    if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !TAGS.has(node.localName)) {
      node.remove();
      continue;
    }
    for (const { name, value } of [...node.attributes]) if (!(ATTRIBUTES.has(name) || /^aria-[a-z]+$/.test(name) || VALUES[name]?.test(value))) node.removeAttribute(name);
  }
  const safe = document.createDocumentFragment();
  safe.append(...body.childNodes);
  return safe;
}

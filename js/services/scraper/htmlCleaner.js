// HTML cleaning and readable content extraction utilities

// Convert messy HTML into a readable plain-text with light structure markers
export function cleanHtmlContent(htmlContent) {
  if (!htmlContent || typeof htmlContent !== 'string') {
    return '';
  }

  try {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;

    function processNode(node, indentLevel = 0) {
      let result = '';
      const indent = '  '.repeat(indentLevel);

      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim();
        if (text) result += text;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const tagName = node.tagName.toLowerCase();
        switch (tagName) {
          case 'p': {
            const pContent = Array.from(node.childNodes)
              .map(child => processNode(child, 0))
              .join('')
              .trim();
            if (pContent) result += '\n\n' + pContent;
            break;
          }
          case 'br':
            result += '\n';
            break;
          case 'div':
          case 'span': {
            const containerContent = Array.from(node.childNodes)
              .map(child => processNode(child, indentLevel))
              .join('');
            if (containerContent.trim()) result += containerContent;
            break;
          }
          case 'ul':
          case 'ol': {
            const listItems = Array.from(node.querySelectorAll('li'));
            if (listItems.length > 0) {
              result += '\n';
              listItems.forEach((li, index) => {
                const bullet = tagName === 'ul' ? '•' : `${index + 1}.`;
                const liContent = Array.from(li.childNodes)
                  .map(child => processNode(child, 0))
                  .join('')
                  .trim();
                if (liContent) result += `\n${indent}${bullet} ${liContent}`;
              });
              result += '\n';
            }
            break;
          }
          case 'h1':
          case 'h2':
          case 'h3':
          case 'h4':
          case 'h5':
          case 'h6': {
            const level = parseInt(tagName.charAt(1));
            const headerMarker = '#'.repeat(level);
            const headerContent = Array.from(node.childNodes)
              .map(child => processNode(child, 0))
              .join('')
              .trim();
            if (headerContent) result += `\n\n${headerMarker} ${headerContent.toUpperCase()}\n`;
            break;
          }
          case 'strong':
          case 'b': {
            const boldContent = Array.from(node.childNodes)
              .map(child => processNode(child, 0))
              .join('')
              .trim();
            if (boldContent) result += `**${boldContent}**`;
            break;
          }
          case 'em':
          case 'i': {
            const italicContent = Array.from(node.childNodes)
              .map(child => processNode(child, 0))
              .join('')
              .trim();
            if (italicContent) result += `*${italicContent}*`;
            break;
          }
          case 'a': {
            const linkText = Array.from(node.childNodes)
              .map(child => processNode(child, 0))
              .join('')
              .trim();
            const href = node.getAttribute('href');
            if (linkText && href) result += `${linkText} [lien: ${href}]`;
            else if (linkText) result += linkText;
            break;
          }
          case 'img': {
            const alt = node.getAttribute('alt') || 'Image';
            const src = node.getAttribute('src');
            result += `[${alt}`;
            if (src) result += ` - ${src}`;
            result += ']';
            break;
          }
          case 'table': {
            const rows = Array.from(node.querySelectorAll('tr'));
            if (rows.length > 0) {
              result += '\n\n';
              rows.forEach(row => {
                const cells = Array.from(row.querySelectorAll('td, th'));
                const cellTexts = cells.map(cell =>
                  Array.from(cell.childNodes)
                    .map(child => processNode(child, 0))
                    .join('')
                    .trim()
                );
                if (cellTexts.length > 0) result += '| ' + cellTexts.join(' | ') + ' |\n';
              });
              result += '\n';
            }
            break;
          }
          default: {
            const otherContent = Array.from(node.childNodes)
              .map(child => processNode(child, indentLevel))
              .join('');
            if (otherContent.trim()) result += otherContent;
          }
        }
      }
      return result;
    }

    const cleanContent = Array.from(tempDiv.childNodes)
      .map(node => processNode(node))
      .join('')
      .trim();

    return cleanContent
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\n+/, '')
      .replace(/\n+$/, '');
  } catch (error) {
    console.error('Erreur lors du nettoyage HTML:', error);
    return htmlContent.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }
}

// Extract readable content from full HTML document string
export function extractReadableContent(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const elementsToRemove = doc.querySelectorAll(
    'script, style, nav, header, footer, aside, .ads, .advertisement, ' +
    '.sidebar, .menu, .navigation, .footer, .comments, .social-share, ' +
    '[class*="ad"], [id*="ad"], [class*="social"], [id*="social"]'
  );
  elementsToRemove.forEach(el => el.remove());

  function extractText(element) {
    let text = '';
    if (element.tagName === 'SCRIPT' || element.tagName === 'STYLE' || element.tagName === 'NOSCRIPT' || element.tagName === 'IFRAME') {
      return '';
    }
    if (element.nodeType === Node.TEXT_NODE) {
      const content = element.textContent.trim();
      if (content && content.length > 10) return content + ' ';
      return '';
    }
    if (element.tagName === 'IMG' && element.alt) return `[Image: ${element.alt}] `;
    if (element.tagName === 'A' && element.href && element.textContent.trim()) return element.textContent.trim() + ' ';
    if (['H1','H2','H3','H4','H5','H6'].includes(element.tagName)) {
      const level = element.tagName.charAt(1);
      const prefix = '#'.repeat(parseInt(level)) + ' ';
      return '\n\n' + prefix + element.textContent.trim() + '\n\n';
    }
    if (['P','DIV','ARTICLE'].includes(element.tagName)) {
      let content = '';
      for (const child of element.childNodes) content += extractText(child);
      if (content.trim()) return content.trim() + '\n\n';
      return '';
    }
    if (['UL','OL'].includes(element.tagName)) {
      let content = '';
      const items = element.querySelectorAll('li');
      items.forEach(item => { content += '• ' + extractText(item).trim() + '\n'; });
      return content ? content + '\n' : '';
    }
    if (element.tagName === 'TABLE') {
      let content = '';
      const rows = element.querySelectorAll('tr');
      rows.forEach(row => {
        const cells = row.querySelectorAll('td, th');
        const cellTexts = Array.from(cells).map(cell => extractText(cell).trim());
        if (cellTexts.some(t => t)) content += '| ' + cellTexts.join(' | ') + ' |\n';
      });
      return content ? '\n' + content + '\n' : '';
    }
    let content = '';
    for (const child of element.childNodes) content += extractText(child);
    return content;
  }

  const title = doc.title || doc.querySelector('title')?.textContent || 'Page sans titre';
  let content = `Titre: ${title}\n\n`;
  const mainContent = doc.querySelector('main, article, .content, .main, #content, #main') || doc.body || doc.documentElement;
  if (mainContent) content += extractText(mainContent);
  return content.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+/g, ' ').trim();
}

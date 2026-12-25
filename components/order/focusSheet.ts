export function focusSheet(sheet: HTMLDivElement | null) {
  if (!sheet) return;
  const previous = document.activeElement;
  const siblings: HTMLElement[] = [];
  for (let node: HTMLElement | null = sheet; node && node !== document.body; node = node.parentElement) {
    for (const other of Array.from(node.parentElement?.children ?? [])) {
      if (other !== node && other instanceof HTMLElement && !other.inert) {
        other.inert = true;
        siblings.push(other);
      }
    }
  }
  sheet.focus({preventScroll:true});
  return () => {
    siblings.forEach(element => {element.inert = false;});
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
  };
}

// Keep previous snapshots on their own document, never in a global undo stack.
export function checkpoint(previous, next, now, force = false) {
  const history = previous?.id === next.id ? previous?.history || [] : [];
  const result = {...next, updatedAt:now, history};
  if (!previous?.snapshot || previous.id !== next.id) return result;
  const pick = ({snapshot,customization,selectedTemplate,generation,kind,title}) =>
    ({snapshot,customization,selectedTemplate,generation,kind,title});
  const old = pick(previous);
  if (JSON.stringify(old) === JSON.stringify(pick(next))) return result;
  if (!force && history.length && Date.parse(now)-Date.parse(history[0].savedAt)<60000 &&
      previous.selectedTemplate === next.selectedTemplate && previous.generation?.generatedAt === next.generation?.generatedAt) return result;
  result.history = [{...old,savedAt:now,updatedAt:previous.updatedAt}, ...history].slice(0,5);
  return result;
}

export function restoreVersion(doc, version) {
  if (!doc.history?.includes(version)) throw Error("Choose a version of this document.");
  const {snapshot,customization,selectedTemplate,generation,kind,title} = version;
  return {...doc,snapshot,customization,selectedTemplate,generation,kind,title};
}

export function publicResumeCopy(resume) {
  const copy = {...resume};
  delete copy.history;
  delete copy.generation;
  delete copy.jobTarget;
  delete copy.targetText;
  return copy;
}

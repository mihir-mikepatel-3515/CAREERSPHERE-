const markers = {
  en:"the and with your will our for from this are you have",
  de:"und mit für eine einen wir ihre sind werden suchen auch bei",
  fr:"les des une avec vous pour dans notre sont nous votre poste",
  es:"una para con nuestro puesto los las eres ofrecemos como buscamos",
  it:"una con della delle alla come lavoro nostri sarà siamo essere",
  nl:"voor een met zijn onze door naar werk deze werkt zoeken jouw",
  pl:"oraz dla naszej pracy będzie wymagania oferujemy doświadczenie przez zespole",
  pt:"para uma com nossos nossa vaga você trabalho são experiência suas",
  sv:"och att dig från är ett till våra söker eller inom arbetar",
};

export function vacancyLanguage(hint, text) {
  if (hint) {
    try { return new Intl.Locale(String(hint).replaceAll("_","-")).language; }
    catch { /* Malformed provider tags fall back to the text. */ }
  }
  const original = String(text || "").slice(0,12000);
  for (const [code,script] of [["gu",/\p{Script=Gujarati}/gu],["hi",/\p{Script=Devanagari}/gu]]) {
    if ((original.match(script)?.length || 0) >= 12) return code;
  }
  const distinct = new Set(original.toLowerCase().normalize("NFC").match(/\p{L}+/gu));
  const ranking = Object.entries(markers).map(([code,words]) =>
    [code,words.split(" ").filter(word => distinct.has(word)).length]).sort((a,b) => b[1]-a[1]);
  return ranking[0][1] >= 3 && ranking[0][1] >= ranking[1][1]+2 ? ranking[0][0] : null;
}

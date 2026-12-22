import { useState, useRef, useEffect } from "react";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js/max";
import s from "./Phone.module.css";
const names = new Intl.DisplayNames(["en"], { type: "region" });
const countries = getCountries()
  .map((id) => ({
    id,
    name: names.of(id),
    flag: Array.from(id, (c) =>
      String.fromCodePoint(c.charCodeAt(0) + 127397),
    ).join(""),
    code: "+" + getCountryCallingCode(id),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));
export default function Phone({ form, setForm }) {
  const [open, toggle] = useState(false),
    [query, search] = useState(""),
    [index, focus] = useState(0);
  const button = useRef(),
    root = useRef(),
    input = useRef();
  const current =
    countries.find((c) => c.id === form.country) ||
    countries.find((c) => c.id === "IN");
  const options = countries.filter((c) =>
    (c.name + " " + c.id + " " + c.code)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    if (open)
      root.current
        .querySelector("[aria-selected=true]")
        ?.scrollIntoView({ block: "nearest" });
  }, [open, index, query]);
  function pick(c) {
    if (!c) return;
    setForm((f) => ({
      ...f,
      country: c.id,
      mobile: f.mobile.startsWith("+") ? "" : f.mobile,
    }));
    toggle(false);
    input.current.focus();
  }
  return (
    <div className="auth-field">
      <label htmlFor="mobile">Phone Number</label>
      <div
        ref={root}
        className={s.line}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            toggle(false);
            button.current.focus();
          }
        }}
      >
        <button
          className={s.prefix}
          type="button"
          ref={button}
          aria-expanded={open}
          aria-label={"Country code " + current.name + " " + current.code}
          onClick={() => {
            search("");
            focus(0);
            toggle(!open);
          }}
        >
          {current.flag} {current.code} ▾
        </button>
        <input
          ref={input}
          id="mobile"
          name="mobile"
          type="tel"
          autoComplete="tel"
          required
          value={form.mobile}
          placeholder="Phone number"
          onChange={(e) => {
            const mobile = e.target.value.replace(/^00/, "+");
            const parsed =
              mobile.startsWith("+") &&
              parsePhoneNumberFromString(mobile, { extract: false });
            setForm((f) => ({
              ...f,
              country: parsed?.country || f.country,
              mobile:
                parsed?.country && parsed.isValid() && !parsed.ext
                  ? parsed.nationalNumber
                  : mobile,
            }));
          }}
        />
        {open && (
          <div className={s.menu}>
            <input
              autoFocus
              role="combobox"
              aria-label="Search countries"
              aria-expanded="true"
              aria-controls="regions"
              aria-activedescendant={options[index]?.id}
              placeholder="Country or dialing code"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                focus(0);
              }}
              onKeyDown={(e) => {
                if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) {
                  e.preventDefault();
                  if (e.key === "Enter") pick(options[index]);
                  else
                    focus(
                      Math.max(
                        0,
                        Math.min(
                          options.length - 1,
                          index + (e.key === "ArrowDown" ? 1 : -1),
                        ),
                      ),
                    );
                }
              }}
            />
            <div id="regions" role="listbox" aria-label="Countries">
              {options.map((c, i) => (
                <button
                  type="button"
                  tabIndex={-1}
                  key={c.id}
                  id={c.id}
                  role="option"
                  aria-selected={i === index}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(c)}
                >
                  {c.flag} {c.name} {c.code}
                </button>
              ))}
              {!options.length && "No matching countries"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

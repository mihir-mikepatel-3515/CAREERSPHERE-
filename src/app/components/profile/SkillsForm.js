
"use client";

import { useState } from "react";
import { Code2, Plus, X } from "lucide-react";

export default function SkillsForm({ skills, onChange }) {
  const [newSkill, setNewSkill] = useState("");

  function addSkill(event) {
    event.preventDefault();

    const skill = newSkill.trim();

    if (!skill) return;

    const exists = skills.some(
      (item) => item.toLowerCase() === skill.toLowerCase()
    );

    if (exists) {
      setNewSkill("");
      return;
    }

    onChange([...skills, skill]);
    setNewSkill("");
  }

  function removeSkill(skill) {
    onChange(skills.filter((item) => item !== skill));
  }

  return (
    <section className="cs-panel cs-form-panel">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <Code2 size={20} />
        </div>
        <div>
          <h2>Skills</h2>
          <p>Highlight your technical and professional skills.</p>
        </div>
      </div>

      <div className="cs-skills-list">
        {skills.map((skill) => (
          <span className="cs-skill-chip" key={skill}>
            {skill}
            <button
              type="button"
              onClick={() => removeSkill(skill)}
              aria-label={`Remove ${skill}`}
            >
              <X size={14} />
            </button>
          </span>
        ))}
      </div>

      {skills.length === 0 && (
        <p className="cs-empty-record">No skills added yet.</p>
      )}

      <form onSubmit={addSkill} className="cs-add-skill-form">
        <input
          value={newSkill}
          onChange={(event) => setNewSkill(event.target.value)}
          placeholder="Add a skill..."
          aria-label="New skill"
        />
        <button type="submit" className="cs-secondary-button">
          <Plus size={17} />
          Add Skill
        </button>
      </form>
    </section>
  );
}

---
name: PR X-ray
description: Understand a pull request before you review it, inside bb.
colors:
  foreground: "var(--foreground)"
  background: "var(--background)"
  card: "var(--card)"
  muted: "var(--muted)"
  muted-foreground: "var(--muted-foreground)"
  border: "var(--border)"
  input: "var(--input)"
  ring: "var(--ring)"
  primary: "var(--primary)"
  secondary: "var(--secondary)"
  state-hover: "var(--state-hover)"
  state-active: "var(--state-active)"
  warning: "var(--warning)"
  warning-text: "var(--warning-text)"
  success: "var(--success)"
  destructive: "var(--destructive)"
typography:
  title:
    fontFamily: "var(--font-sans)"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: "1.375rem"
  body:
    fontFamily: "var(--font-sans)"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.43
  body-small:
    fontFamily: "var(--font-sans)"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
  label:
    fontFamily: "var(--font-sans)"
    fontSize: "11px"
    fontWeight: 500
  overline:
    fontFamily: "var(--font-sans)"
    fontSize: "10px"
    fontWeight: 400
    letterSpacing: "0.025em"
  code:
    fontFamily: "var(--font-mono)"
    fontSize: "0.75rem"
rounded:
  sm: "calc(var(--radius) - 4px)"
  md: "calc(var(--radius) - 2px)"
  lg: "var(--radius)"
  xl: "calc(var(--radius) + 4px)"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.state-hover}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
  tag-chip:
    backgroundColor: "transparent"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  attention-pill:
    textColor: "{colors.warning-text}"
    rounded: "{rounded.full}"
    padding: "0 6px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
---

# Design System: PR X-ray

<!-- impeccable:design-map -->
Name: PR X-ray
Colors: primary: foreground var(--foreground); tertiary: warning var(--warning); neutral: background var(--background); primary: primary var(--primary); tertiary: warning-text var(--warning-text) (+11 more in the sidecar)
Fonts: var(--font-sans) (title, body, body-small, label, overline); var(--font-mono) (code)
Type sizes: title 0.9375rem, body 0.8125rem, body-small 0.75rem, label 11px, overline 10px, code 0.75rem
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 6 24px, 8 32px
Radius: sm calc(var(--radius) - 4px), md calc(var(--radius) - 2px), lg var(--radius), xl calc(var(--radius) + 4px), full 9999px
North Star: "The Light Table"
Rules:
- The Borrowed Light Rule. Every color is a bb theme variable.
- The One Attention Rule. Anything that asks the reviewer to act uses the warning family.
- The Repo-Is-Mono Rule. If the text is copied from the repository (path, SHA, branch), set it in mono.
- The Light Table Rule. Nothing on the page casts a real shadow.
Don't:
- Don't hard-code hex colors or font families in plugin UI.
- Don't add shadows to on-page cards beyond the hairline; save real elevation for floating layers.
- Don't put more than one solid (primary) button in the same area.
- Don't load remote images or media in comment or analysis content; show links or plain text.
Do:
- Do use bb theme variables for every color, font, radius and shadow.
- Do build from `components/ui` before writing a new control.
- Do route every "needs your attention" signal through the warning family (tint fill, 50–70% border, `warning-text`).
- Do set repository text (paths, SHAs) in mono.
- Do keep hover instant (`duration-0` in, 150ms out) on controls.
Components (11): Buttons, Chips, Navigation, Primary Button, Outline Button, Ghost Button, Input, Tag Chip, Attention Pill, Open Comment Thread, Diagram Pin Target
Map: components/ui/button.tsx
Map: components/ui
Full: .impeccable/design-full.md (read a section when you need its detail)

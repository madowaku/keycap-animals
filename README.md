# Keycap Animals MVP

Keyboard input becomes a small garden of keycap-shaped animal companions.

## Run

```powershell
python -m http.server 5174 --bind 127.0.0.1
```

Open http://127.0.0.1:5174/.

## Implemented MVP

- 12 fixed MVP animals: A, C, D, E, F, H, K, M, P, Q, R, V
- A-Z input stats with daily and total counts
- Top 5 animals for today
- Pressed, active, top, idle, and sleepy visual states
- X custom animal editor with saved look settings
- LocalStorage persistence for stats, X config, and sound settings
- Sound Lab with Animal, Mechanical, Puni, Cyber, and Pentatonic modes


# Code hérité (non utilisé par l'application)

Fichiers de l'ancienne version « vanilla JS » remplacés par l'application React (`src/frontend/src/`).
Ils ont été déplacés ici le 30/11/2026 (rien n'a été supprimé) :

| Fichier | Remplacé par |
|---|---|
| `frontend/app.js` | `src/frontend/src/App.jsx` + vues React (importait MediaPipe 0.10.14 depuis un CDN) |
| `frontend/collector.js`, `frontend/collector.html` | `src/frontend/src/components/CollectorView.jsx` |
| `frontend/canvas.html` | `src/frontend/src/components/ComponentCanvas.jsx` |
| `frontend/alphabet_mlp.onnx` | Inutilisé par le frontend (l'inférence se fait en JS pur avec `alphabet_weights.json`) ; l'original reste dans `models/web_exported/` |
| `test_edge.html` | Page de test vide |

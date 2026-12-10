# Ruchy Browna 2D – symulacja Monte-Carlo

Fizyka, zadanie 10. Dawid Lubański, grupa 6, nr albumu 183632.

Symulacja w przeglądarce: **https://TWÓJ-LOGIN.github.io/ruchy-browna/**

Program losuje kierunek każdego kroku cząsteczki (kąt z przedziału 0–2π) i liczy jej położenie
x_k = x_(k-1) + r·cos φ, y_k = y_(k-1) + r·sin φ oraz odległość od startu s = √(x² + y²).

- trajektoria z animacją i wykres s(k) dla n do 10¹⁰ kroków,
- seria n = 10² … 10¹⁰ (M cząsteczek, średnia, s_RMS, niepewności, dopasowanie s = C·nᵃ),
- zapis danych do brown.xls / CSV.

Pliki: `index.html` (strona), `styl.css` (wygląd), `symulacja.js` (obliczenia i wykresy). Bez dodatkowych bibliotek.

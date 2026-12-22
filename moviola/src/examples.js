export const EXAMPLES = [
  { id: 'bubble', title: 'Bubble sort', note: 'I valori grandi risalgono come bolle', film: 'val', focus: 'v', at: 0.45, code: `#include <iostream>
using namespace std;

const int N = 12;

void bubbleSort(int v[], int n) {
    for (int i = 0; i < n - 1; i++) {
        bool scambiato = false;
        for (int j = 0; j < n - 1 - i; j++) {
            if (v[j] > v[j + 1]) {
                int temp = v[j];
                v[j] = v[j + 1];
                v[j + 1] = temp;
                scambiato = true;
            }
        }
        if (!scambiato) break;
    }
}

int main() {
    int v[N] = {42, 17, 88, 5, 63, 29, 71, 12, 96, 34, 50, 8};

    bubbleSort(v, N);

    for (int i = 0; i < N; i++) {
        cout << v[i] << " ";
    }
    cout << endl;
    return 0;
}
` },
  { id: 'fibonacci', title: 'Fibonacci ricorsivo', note: 'Una funzione che chiama se stessa', film: 'calls', at: 0.38, code: `#include <iostream>
using namespace std;

int fib(int n) {
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
}

int main() {
    int risultato = fib(8);
    cout << "fib(8) = " << risultato << endl;
    return 0;
}
` },
  { id: 'hanoi', title: 'Torre di Hanoi', note: 'Ricorsione e array insieme', film: 'calls', at: 0.5, code: `#include <iostream>
using namespace std;

const int DISCHI = 5;
int torri[3][DISCHI];
int altezza[3];

void sposta(int da, int a) {
    altezza[da]--;
    int disco = torri[da][altezza[da]];
    torri[da][altezza[da]] = 0;
    torri[a][altezza[a]] = disco;
    altezza[a]++;
}

void hanoi(int n, int da, int a, int appoggio) {
    if (n == 0) return;
    hanoi(n - 1, da, appoggio, a);
    sposta(da, a);
    hanoi(n - 1, appoggio, a, da);
}

int main() {
    for (int i = 0; i < DISCHI; i++) {
        torri[0][i] = DISCHI - i;
    }
    altezza[0] = DISCHI;

    hanoi(DISCHI, 0, 2, 1);

    cout << "Dischi sulla terza torre: " << altezza[2] << endl;
    return 0;
}
` },
  { id: 'crivello', title: 'Crivello di Eratostene', note: 'I numeri primi per esclusione', film: 'val', focus: 'primo', at: 0.55, code: `#include <iostream>
using namespace std;

int main() {
    const int N = 60;
    bool primo[N];

    for (int i = 0; i < N; i++) primo[i] = true;
    primo[0] = false;
    primo[1] = false;

    for (int i = 2; i * i < N; i++) {
        if (primo[i]) {
            for (int m = i * i; m < N; m += i) {
                primo[m] = false;
            }
        }
    }

    for (int i = 0; i < N; i++) {
        if (primo[i]) cout << i << " ";
    }
    cout << endl;
    return 0;
}
` },
  { id: 'selezione', title: 'Selection sort', note: 'Cerca il minimo e lo mette al suo posto', film: 'val', focus: 'v', at: 0.5, code: `#include <iostream>
using namespace std;

int main() {
    const int N = 10;
    int v[N] = {64, 25, 12, 90, 22, 11, 77, 38, 50, 3};

    for (int i = 0; i < N - 1; i++) {
        int min = i;
        for (int j = i + 1; j < N; j++) {
            if (v[j] < v[min]) min = j;
        }
        swap(v[i], v[min]);
    }

    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}
` },
  { id: 'binaria', title: 'Ricerca binaria', note: 'Scrivi tu il numero da cercare', film: 'lines', at: 1, input: '47\n', code: `#include <iostream>
using namespace std;

int cerca(const int v[], int n, int x) {
    int sx = 0, dx = n - 1;
    while (sx <= dx) {
        int medio = (sx + dx) / 2;
        if (v[medio] == x) return medio;
        if (v[medio] < x) sx = medio + 1;
        else dx = medio - 1;
    }
    return -1;
}

int main() {
    int v[] = {3, 8, 15, 21, 26, 33, 39, 47, 52, 60, 71, 85, 94};
    int n = sizeof(v) / sizeof(v[0]);
    int x;

    cout << "Numero da cercare: ";
    cin >> x;

    int pos = cerca(v, n, x);
    if (pos >= 0) cout << "Trovato in posizione " << pos << endl;
    else cout << "Non c'e'" << endl;
    return 0;
}
` },
  { id: 'regine', title: 'Otto regine', note: 'Prova, sbaglia, torna indietro', film: 'val', focus: 'scacchiera', at: 0.6, code: `#include <iostream>
using namespace std;

const int N = 8;
int scacchiera[N][N];

bool sicura(int r, int c) {
    for (int i = 0; i < r; i++) {
        if (scacchiera[i][c]) return false;
        int d = r - i;
        if (c - d >= 0 && scacchiera[i][c - d]) return false;
        if (c + d < N && scacchiera[i][c + d]) return false;
    }
    return true;
}

bool risolvi(int r) {
    if (r == N) return true;
    for (int c = 0; c < N; c++) {
        if (sicura(r, c)) {
            scacchiera[r][c] = 1;
            if (risolvi(r + 1)) return true;
            scacchiera[r][c] = 0;
        }
    }
    return false;
}

int main() {
    risolvi(0);
    for (int r = 0; r < N; r++) {
        for (int c = 0; c < N; c++) cout << (scacchiera[r][c] ? "Q " : ". ");
        cout << endl;
    }
    return 0;
}
` },
  { id: 'lista', title: 'Lista concatenata', note: 'struct, puntatori, new e delete', film: 'lines', at: 0.55, code: `#include <iostream>
using namespace std;

struct Nodo {
    int valore;
    Nodo* prossimo;
};

void aggiungi(Nodo*& testa, int x) {
    Nodo* nuovo = new Nodo;
    nuovo->valore = x;
    nuovo->prossimo = testa;
    testa = nuovo;
}

Nodo* inverti(Nodo* testa) {
    Nodo* prima = nullptr;
    while (testa != nullptr) {
        Nodo* dopo = testa->prossimo;
        testa->prossimo = prima;
        prima = testa;
        testa = dopo;
    }
    return prima;
}

int main() {
    Nodo* lista = nullptr;
    for (int i = 1; i <= 5; i++) aggiungi(lista, i * 10);

    lista = inverti(lista);

    for (Nodo* p = lista; p != nullptr; p = p->prossimo) {
        cout << p->valore << " -> ";
    }
    cout << "fine" << endl;

    while (lista != nullptr) {
        Nodo* via = lista;
        lista = lista->prossimo;
        delete via;
    }
    return 0;
}
` },
  { id: 'quicksort', title: 'Quicksort', note: 'Divide il problema a metà, ogni volta', film: 'val', focus: 'v', at: 0.4, code: `#include <iostream>
#include <vector>
using namespace std;

void quicksort(vector<int>& v, int sx, int dx) {
    if (sx >= dx) return;
    int pivot = v[(sx + dx) / 2];
    int i = sx, j = dx;
    while (i <= j) {
        while (v[i] < pivot) i++;
        while (v[j] > pivot) j--;
        if (i <= j) {
            swap(v[i], v[j]);
            i++;
            j--;
        }
    }
    quicksort(v, sx, j);
    quicksort(v, i, dx);
}

int main() {
    srand(7);
    vector<int> v(24);
    for (int i = 0; i < v.size(); i++) v[i] = rand() % 100;

    quicksort(v, 0, v.size() - 1);

    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}
` },
  { id: 'media', title: 'Trova l\'errore: la media', note: 'Il risultato è assurdo. Perché?', film: 'lines', at: 1, code: `#include <iostream>
using namespace std;

int main() {
    int voti[5] = {7, 8, 6, 9, 7};
    int somma;

    for (int i = 0; i < 5; i++) {
        somma = somma + voti[i];
    }

    double media = somma / 5;
    cout << "Media: " << media << endl;
    return 0;
}
` },
  { id: 'fuori', title: 'Trova l\'errore: un passo di troppo', note: 'Il classico <= al posto di <', film: 'lines', at: 1, code: `#include <iostream>
using namespace std;

int massimo(int v[], int n) {
    int max = v[0];
    for (int i = 1; i <= n; i++) {
        if (v[i] > max) max = v[i];
    }
    return max;
}

int main() {
    int temperature[7] = {12, 15, 11, 18, 21, 19, 14};
    cout << "La piu' alta: " << massimo(temperature, 7) << endl;
    return 0;
}
` },
];

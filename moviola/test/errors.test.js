import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/compiler.js';
import { main } from './helpers.js';

// [corpo del main, messaggio atteso, riga (il corpo inizia alla 10)]
const BAD = [
  ['int a = 5\ncout << a;', /punto e virgola dopo "5"/, 10],
  ['cuot << 1;', /variabile "cuot"/, 10, /cout/],
  ['int x = 1;\nint x = 2;', /già stata dichiarata/, 11],
  ['int a = "ciao";', /Serve un int, ma questo è un const char\*/], ['string s = 5;', /Serve un string/],
  ['const int n = 3; n = 4;', /const/], ['int n = 5; int v[n];', /deve essere una costante/],
  ['int v[2] = {1,2,3};', /2 elementi, ma hai scritto 3/], ['cin << 3;', /non funziona/, 10, />>/],
  ['int x; cin >> "Dimmi" >> x;', /Dopo cin/], ['int v[3]; v = 5;', /tutto insieme/], ['5 = 3;', /A sinistra/],
  ['if (true { }', /per chiudere la condizione/], ['int a = 08x;', /Numero|numero/], ["char c = 'ab';", /un solo carattere/],
  ['cout << "ciao;', /Virgolette mai chiuse/], ['string s = "a" + "b";', /non si sommano/], ['double d = 5 % 2.0;', /%/],
  ['int v[3]; cout << v.size();', /non ha .size/], ['else cout << 1;', /else/], ['foo(3);', /funzione "foo"/],
  ['cout << sqrt(1,2);', /1 valore/], ['break;', /ciclo/], ['int class = 3;', /parola riservata/], ['int 2a = 3;', /2a/],
  ['cout << max(1, 2.5);', /stesso tipo/], ['vector<int> v; cout << v;', /vector non si stampa/],
];
for (const [src, re, line, hint] of BAD) {
  test(src.replace(/\n/g, ' '), () => assert.throws(() => compile(main(src)), e => {
    assert.match(e.message, re); if (line) assert.equal(e.line, line); if (hint) assert.match(e.hint, hint);
    assert.ok(e.constructor.name === 'CppError'); return true;
  }));
}
test('programmi interi sbagliati', () => {
  const t = (s, re) => assert.throws(() => compile(s), e => re.test(e.message + ' ' + e.hint) || assert.fail(e.message));
  t('#include <iostream>\nint main(){cout<<1;}', /std/); t('using namespace std;\nint main(){cout<<1;}', /iostream/);
  t('int main(){f();}\nvoid f(){}', /più sotto/); t('int Main(){return 0;}', /main/); t('int f(int);int main(){f(1);}', /non definita/);
  t('int main(){ int a = 1;', /graffa/); t('struct A{int x;}\nint main(){}', /punto e virgola/); t('int f(int a){return a;}int main(){f();}', /1 valore, ne hai scritti 0/);
  t('#include <iostrem>\nint main(){}', /iostrem/); t('class A{};int main(){}', /classi/);
});
test('avvisi', () => {
  const w = s => compile(main(s)).warnings.map(x => x.msg).join();
  assert.match(w('int a=1; if (a = 2) a++;'), /assegnando/); assert.match(w('int a=1,b=2; double m = a / b;'), /divisione tra interi/);
  assert.match(w('for (int i=0;i<3;i++); { }'), /corpo/); assert.match(w('int a=2; int b = a^2;'), /potenza/);
  assert.match(w('int a=1; if (0 < a < 5) a++;'), /catena/); assert.equal(w('int a=1; double m = a / 2.0; if ((a = 3)) a++;'), '');
});

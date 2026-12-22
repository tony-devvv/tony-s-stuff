// Ogni frammento viene eseguito sia da Moviola sia da g++: stesso output, byte per byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run, main, gpp, hasGpp } from './helpers.js';
import { EXAMPLES } from '../src/examples.js';
import { compare } from './fuzz.js';

const SNIPPETS = {
  'promozioni e sizeof': `short a=30000,b=30000; char c=100; cout<<a+b<<' '<<c+c<<' '<<sizeof(a+b)<<sizeof(c)<<sizeof(c+c)<<sizeof('a')<<sizeof(1.f)<<sizeof(long)<<sizeof(int*)<<sizeof(string)<<sizeof(vector<int>); unsigned char u=255; u++; cout<<(int)u; short s=32767; s++; cout<<s<<endl; cout<<-1/2u<<' '<<(-1<1u)<<' '<<(1?-1:1u)<<endl;`,
  'virgola mobile': `double d[]={0.1,1e10,1e-5,123456789,0.5,2.5,1e6,999999.5,1e100,-0.0,100000,3.0}; for(double x:d) cout<<x<<' '<<x/3<<'\\n'; cout<<fixed; for(int p=0;p<5;p++) cout<<setprecision(p)<<0.5<<' '<<2.5<<' '<<0.125<<' '<<1.005<<' '<<-2.675<<endl; cout<<scientific<<12345.678<<' '<<0.0<<endl; cout<<defaultfloat<<1.0/0<<' '<<-1.0/0<<' '<<-1.5f*0.1f<<' '<<-58.1f*18.25<<endl; float f=0.1f; cout<<f+0.2<<' '<<f*3<<endl;`,
  'manipolatori': `cout<<setw(6)<<42<<'|'<<left<<setw(6)<<"ab"<<'|'<<right<<setfill('*')<<setw(6)<<1.5<<'|'<<boolalpha<<true<<setw(7)<<false<<noboolalpha<<true<<hex<<255<<oct<<8<<dec<<10<<setw(3)<<'c'<<endl; cout.precision(3); cout<<3.14159<<endl;`,
  'stringhe': `string s="ciao"; s+=' '; s+="mondo"; s[0]='C'; cout<<s<<s.size()<<s.substr(5)<<s.substr(0,2)<<s.find('o')<<s.find("zz")<<(s<"Dado")<<(s=="x")<<s.back()<<s.at(1)<<endl; s.insert(0,">> "); s.erase(3,1); s.pop_back(); cout<<s<<s.empty()<<endl; reverse(s.begin?0:0,0);`.replace(/ reverse\(.*$/, ''),
  'stringhe utf8 e conversioni': `string s="perché"; cout<<s.length()<<s<<to_string(3.5)<<to_string(42)<<stoi("12abc")+1<<stod("2.5e1")<<endl; for(char c: string("aB1 ")) cout<<(isupper(c)?1:0)<<(char)toupper(c)<<(isdigit(c)?1:0); string t="roma"; for(char&c:t); swap(t[0],t[3]); t[1]++; t[2]+=1; cout<<t<<endl;`.replace(' for(char&c:t);', ''),
  'char array': `char s[20]="ciao"; char t[]="mondo"; cout<<s<<sizeof(t); int i=0; while(s[i]!='\\0') i++; cout<<i<<endl; char c='A'; cout<<char(c+2)<<c+2<<(char)('a'+3)<<'\\t'<<'\\\\'<<endl;`,
  'matrici': `int m[3][4]={{1,2},{3}}; m[2][3]=9; int s=0; for(auto &r:m) for(int x:r) s=s*3+x; int q[2][2]={1,2,3,4}; cout<<s<<q[1][0]<<sizeof(m)<<sizeof(m[0])<<endl; int k[][3]={{1,2,3},{4,5,6}}; cout<<sizeof(k)/sizeof(k[0])<<k[1][2]<<endl;`,
  'puntatori': `int v[5]={1,2,3,4,5}; int*p=v+1; cout<<*p<<p[2]<<*(p+1)<<(p-v)<<(p>v)<<*p++<<*p<<++*p<<endl; int**pp=&p; **pp=50; cout<<v[2]<<endl; const int*q=v; q+=2; cout<<*q<<(q==&v[2])<<(p==nullptr)<<endl; int*n=new int[3]{7,8}; cout<<n[0]+n[1]+n[2]; delete[] n; int*z=new int(5); *z*=2; cout<<*z; delete z;`,
  'vector': `vector<int> v={3,1,2}; v.push_back(9); v.insert(v.begin()+1,7); v.erase(v.begin()); for(int x:v)cout<<x; sort(v.begin(),v.end()); reverse(v.begin(),v.end()); for(auto x:v)cout<<x; v.resize(6); v.resize(5,1); v.back()=4; cout<<v.size()<<v.front()<<v.back(); vector<int> w=v; w[0]=0; cout<<v[0]<<w[0]; vector<vector<string>> g(2,vector<string>(2,"x")); g[1][0]+="y"; auto h=g; h[0][0]="z"; cout<<g[0][0]<<g[1][0]<<h[0][0]<<g[0].size(); v.clear(); cout<<v.empty()<<endl; vector<double> d(3,1.5); double s=0; for(double x:d)s+=x; cout<<s; int a[4]; fill(a,a+4,6); cout<<a[3];`,
  'controllo di flusso': `int c=0; for(int i=0;i<10;i++){ if(i%2) continue; if(i>6) break; for(int j=0;;j++){ if(j==i) break; c+=j; } } int k=5; do{ k--; if(k==2) continue; c+=k; }while(k>0); while(k<3) {k++; switch(k){case 1: c+=100; case 2: c+=10; break; default: c++;}} cout<<c<<k; int a=1,b=2; a=b=7; a+=b-=3; cout<<a<<b<<(a,b)<<(a>b?a:b)<<!a<<~a<<(a^b)<<(a<<3)<<(-17>>2)<<endl;`,
  'cortocircuito': `int n=0; bool r = false && ++n; r = r || true || ++n; int z=0; if(z!=0 && 10/z>1) n=9; cout<<n<<r; int i=5; int j=i++ + 2; cout<<i<<j<<i--<<--i<<endl;`,
  'matematica': `cout<<pow(2,0.5)<<' '<<floor(-2.5)<<ceil(2.1)<<round(2.5)<<round(-2.5)<<abs(-3)<<fabs(-2.5)<<abs(-2.5)<<' '<<fmod(7,3)<<max(2,3)<<min(2.5,1.5)<<max(string("a"),string("b"))<<INT_MAX<<' '<<LLONG_MIN<<endl; long long x=1LL<<40; unsigned long long y=0; y--; cout<<x<<' '<<y<<' '<<(int)3.99<<(int)-3.99<<' '<<7%-3<<-7/2<<endl;`,
};
const PROGRAMS = {
  'struct, riferimenti, overload': `#include <iostream>
#include <vector>
using namespace std;
struct Punto { double x, y; };
struct Studente { string nome = "?"; int voti[3]; Punto p; vector<int> extra; };
enum Colore { ROSSO, VERDE = 5, BLU };
typedef long long ll;
int tot = 3; string gs = "g"; vector<int> gv = {1, 2, 3};
void f(int x) { cout << "int" << x; } void f(double x) { cout << "double" << x; } void f(string x) { cout << "string" << x; } void f(char x) { cout << "char" << x; }
Punto somma(Punto a, const Punto& b) { a.x += b.x; a.y += b.y; return a; }
int& el(int v[], int i) { return v[i]; }
void alza(Studente& s) { for (int& v : s.voti) v++; s.extra.push_back(s.voti[0]); }
bool pari(int n); bool dispari(int n) { return n == 0 ? false : pari(n - 1); } bool pari(int n) { return n == 0 ? true : dispari(n - 1); }
int pot(int b, int e = 2) { int r = 1; while (e--) r *= b; return r; }
int conta() { return ++tot; }
void perValore(vector<int> v) { v[0] = 99; } void perRif(vector<int>& v) { v[0] = 99; }
int main() {
  f(1); f(1.5); f("a"); f('c'); f(true); f(2.5f); cout << endl;
  Punto a = {1, 2}, b{3, 4}; Punto c = somma(a, b); cout << a.x << c.x << c.y << somma(c, c).y << endl;
  Studente s; s.voti[0] = s.voti[1] = 6; s.voti[2] = 7; s.p = a; alza(s); alza(s); Studente t = s; t.voti[0] = 0; t.extra[0] = 1; t.nome += "!";
  cout << s.nome << s.voti[0] << s.voti[2] << s.extra.size() << s.extra[0] << t.extra[0] << t.nome << s.p.y << endl;
  int v[3] = {1, 2, 3}; el(v, 1) = 20; el(v, 2)++; cout << v[1] << v[2] << pari(10) << dispari(7) << pot(3) << pot(2, 10) << endl;
  Colore k = VERDE; cout << k << BLU << ROSSO; ll big = 3000000000; cout << big << conta() + conta() * 10 << tot << endl;
  perValore(gv); cout << gv[0]; perRif(gv); cout << gv[0] << gs << endl;
  Studente classe[2]; classe[1].nome = "Ada"; swap(classe[0], classe[1]); cout << classe[0].nome << classe[1].nome << endl;
  Punto* q = new Punto{5, 6}; q->x++; (*q).y *= 2; cout << q->x << q->y; delete q;
  const Punto& r = somma(a, a); cout << r.x; const int& u = 5; cout << u << endl;
  { int tot = 100; tot++; cout << tot << ::string("x").size(); } cout << tot;
}`.replace('::string', 'string'),
};
const INPUTS = [
  ['somma finché ci sono numeri', main('int x, s = 0; while (cin >> x) s += x; cout << s << cin.fail();'), '1 2\n3\n -4 '],
  ['parole e righe', main('string a, b; int n; cin >> n >> a; cin.ignore(); getline(cin, b); char c; cin >> c; double d; cin >> d; cout << n << "|" << a << "|" << b << "|" << c << "|" << d;'), '7 ciao\nuna riga intera\nx3.25'],
  ['input sbagliato', main('int a = 5, b = 6; cin >> a >> b; cout << a << b << (cin ? 1 : 0);'), '12 abc'],
  ['fuori intervallo', main('int a = 5; short s = 1; cin >> a; cout << a << cin.fail(); cin.clear(); cin >> s; cout << s;'), '99999999999 7'],
];
const skip = hasGpp ? false : 'g++ non installato';
for (const [name, body] of Object.entries(SNIPPETS)) test(name, { skip }, () => { const s = main(body), r = run(s); assert.equal(r.error, null); assert.equal(r.out, gpp(s)); });
for (const [name, s] of Object.entries(PROGRAMS)) test(name, { skip }, () => { const r = run(s); assert.equal(r.error, null); assert.equal(r.out, gpp(s)); });
for (const [name, s, i] of INPUTS) test('cin: ' + name, { skip }, () => assert.equal(run(s, i).out, gpp(s, i)));
for (const e of EXAMPLES) {
  if (['media', 'fuori', 'quicksort'].includes(e.id)) continue; // bug voluti, oppure rand()
  test('esempio: ' + e.title, { skip }, () => assert.equal(run(e.code, e.input).out, gpp(e.code, e.input)));
}
test('50 programmi casuali', { skip }, () => assert.equal(compare(1, 50)?.why, undefined));

# WebSocket Fayl-Upload Test Labı (Palo Alto firewall üçün)

Bu kiçik lab faylı **WebSocket tuneli** üzərindən upload edir — məhz Palo Alto-nun
`websocket` tətbiqi kimi gördüyü və File Blocking-in tuta bilmədiyi ssenari.
Məqsəd: öz firewall siyasətlərini (File Blocking, App-ID, URL Filtering, decryption)
nəzarətli mühitdə yoxlamaq.

## Tələblər
- Node.js 18+ (yoxla: `node --version`)

## Quraşdırma
```bash
cd ws-upload-test
npm install
```

## İşə salma
```bash
npm start
# və ya fərqli portda:
PORT=8080 node server.js
```
Sonra brauzerdə aç: `http://SERVER-IP:8080`
Fayl seç → "WebSocket üzərindən göndər" → server `uploads/` qovluğuna yazır.

## Firewall testini necə aparmalı

1. **Test maşınını istifadəçi zonasına qoy** (real user kimi çıxsın).
2. Serveri xarici/DMZ tərəfdə qaldır ki, trafik firewall-dan keçsin.
3. Brauzerdən fayl göndər.
4. Palo Alto-da **Monitor → Traffic** loguna bax:
   - Application `websocket` görünürmü?
   - `decrypted` sütunu nə göstərir?
5. **Monitor → Data Filtering / Threat** loglarına bax — File Blocking tətiklənibmi?

### Nəyi yoxlayırsan
- **Decryption yoxdursa:** trafik şifrəli keçir, fayl görünmür.
- **Decryption varsa amma app `websocket`-də qalırsa:** File Blocking faylı tuta bilmir
  (tunel dekoderlə açılmır). Sənin əsas problemin budur.
- **Siyasət düzgün qurulubsa:** websocket allow-list-dən kənar hədəflərə bloklanmalı,
  və/və ya böyük upload alert verməlidir.

## HTTPS (wss://) ilə real test üçün
Real ssenariyə (443/TLS) yaxın olmaq üçün serveri reverse proxy (nginx/caddy) arxasına
qoyub sertifikatla `wss://` işlət. Onda firewall decryption-u da real şəkildə test olunur.
Sadə self-signed nümunə üçün caddy: `caddy reverse-proxy --from https://test.local --to localhost:8080`

## Fayllar
- `server.js` — WebSocket + HTTP server
- `public/index.html` — brauzer upload səhifəsi
- `wsclient.js` — brauzersiz avtomatik test client (`node wsclient.js`)
- `uploads/` — qəbul olunan fayllar buraya düşür

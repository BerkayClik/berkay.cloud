---
title: "PS5’te Discord nasıl açılır?"
description: "Türkiye'de engelli olan Discord'u PS5'te açmak için modemin yanına bir Raspberry Pi Zero 2 W koyduk. PS5'te sadece DNS değişiyor, oyun trafiği Pi'ye uğramıyor."
pubDate: 2026-11-24
lang: tr
---

PS5'te en büyük derdim, arkadaşlarla her akşam oynadığımız NBA 2K27 geceleri. Kendimizi öyle bir min-max noktasında bulduk ki PS'in sohbetindeki delay bile bizi rahatsız etmeye başladı :D Discord'a geçelim dedik. Discord da Türkiye'de engelli tabii.

Bilgisayarda GoodbyeDPI'ı açıp geçiyorsun ama PS5'e program kuramıyorsun, VPN ayarı da yok. Elinde sadece network ayarlarındaki birkaç kutucuk var.

Modemin yanına bir Raspberry Pi Zero koyarak bir akşamda hallettik. Yolda epey şey ters gitti, onları da olduğu sırayla yazdım, saçmaladığım yerler dahil. Aynısını kurmak isteyen olursa diye komutlar ve config dosyaları da yazının içinde.

Baştan söyleyeyim, işin çoğunu Claude Code yaptı. Pi'ye SSH ile bağlanıp komutları çalıştıran ve ölçümleri alan oydu, ben kablo takıp PS5'in ayarlarına girdim ve ekranda ne gördüğümü ona yazdım.

## Modemde neden yapmadım

Hat Turkcell Superonline, modem de onların verdiği TP-Link EX530v. İlk düşündüğüm şey modeme OpenWrt atıp zapret'i oraya kurmaktı, böylece evdeki bütün cihazlarda Discord açılmış olacaktı.

EX530v OpenWrt'nin sitesinde geçiyor ama resmi desteği ve hazır image'ı yok. Kurmak için kutuyu açıp karttaki serial porta kablo bağlamak gerekiyor ve bir adım ters giderse modem bir daha açılmayabiliyor. Modem operatörün olduğu için bunu denemedim. Evde daha önce kurduğum bir Raspberry Pi Zero 2 W vardı, onu kullandım.

## Pi'yi kart okuyucu olmadan kurmak

Pi'yi fişe taktığımda network'te görünmedi, üstündeki yeşil ışık da durmadan yanıp sönüyordu. Bu yanıp sönme bir hata koduymuş ve kaç kere yandığını saymak gerekiyormuş. İlk sayışta yedi mi sekiz mi emin olamadım, bir ara yedincisi uzun yanıyor gibi geldi, sonunda hepsinin kısa olduğuna karar verdim. Yedi kısa "kernel bulunamadı" anlamına geliyor, yani SD karttaki sistem bozulmuştu ve kartı baştan yazmam gerekiyordu.

Bende M4 MacBook Air var, SD kart girişi yok, kart okuyucum da yok. Neyse ki Pi Zero, SD kart takılı değilken USB'den boot etmeyi deniyor ve Raspberry Pi'nin `rpiboot` aracı o haldeki Pi'yi kart okuyucuya çeviriyor.

![Pi Zero 2 W'nin portları ve kart okuyucu olmadan SD kartı Mac'e bağlamanın adımları](./02-pi-portlari.png)

```bash
brew install libusb pkg-config
git clone --depth=1 https://github.com/raspberrypi/usbboot
cd usbboot && make
./rpiboot -d mass-storage-gadget
```

Kart Mac'te disk olarak görününce Raspberry Pi Imager'da şunları seçtim.

- Cihaz: Raspberry Pi Zero 2 W
- OS: Raspberry Pi OS Lite (64-bit)
- Hostname: `pizero`
- WiFi: evdeki 2,4 GHz network'ün SSID'si ve şifresi, ülke TR
- SSH: açık

## WiFi ve static IP

Kartı yazıp Pi'yi tekrar prize taktım ama yedi dakika bekledikten sonra hala network'te yoktu. Zero 2 W sadece 2,4 GHz görüyor, bizim modemde de 2,4 ile 5 GHz aynı SSID'yi kullanıyormuş (ben modemin arayüzüne bakıp 2,4 GHz kapalı sanmıştım). İkisine ayrı SSID verdik, Pi'nin fişini çekip taktım ve bir dakika sonra bağlandı. İkisini aynı anda yaptığımız için hangisinin işe yaradığını bilmiyorum.

Sonra Mac'in SSH key'ini Pi'ye kopyaladım ve Pi'ye static IP verdik.

```bash
ssh-copy-id kullanici@192.168.1.9

# Pi'de: connection adını "nmcli con show" ile bulabilirsin
sudo nmcli con mod "CONNECTION_ADI" ipv4.method manual \
  ipv4.addresses 192.168.1.250/24 ipv4.gateway 192.168.1.1 ipv4.dns 1.1.1.1
```

192.168.1.250'yi, modemin DHCP'den o kadar yukarıyı dağıtmayacağını düşünerek seçmiştik. Sonradan baktığımızda modemin 192.168.1.2'den 254'e kadar dağıttığını gördük, o yüzden modemin arayüzünden bu IP'yi Pi'ye rezerve ettik.

## Engel nasıl çalışıyor

Kuruluma geçmeden önce Superonline'ın Discord'u nasıl engellediğine baktık ve iki ayrı katman olduğunu gördük.

![Superonline'ın Discord'u DNS ve DPI ile iki katmanda engellemesi](./01-engel.png)

İlki DNS. Modemin DNS'ine `discord.com` sorulunca Discord'un IP'si yerine alakasız bir IP dönüyor.

```bash
dig +short discord.com @192.168.1.1   # 195.175.254.2
dig +short discord.com @1.1.1.1       # 162.159.x.x, gerçek IP'ler
```

DNS'i 1.1.1.1 yapmak yetmiyor, çünkü gerçek IP'ye bağlanmaya çalışınca bağlantı timeout'a düşüyor. Aynı IP'ye SNI'da `cloudflare.com` yazarak gidince ise cevap geliyor.

```bash
# Aynı IP, iki ayrı SNI
curl -m 8 --resolve discord.com:443:162.159.137.232 https://discord.com/          # timeout
curl -m 8 -k --resolve cloudflare.com:443:162.159.137.232 https://cloudflare.com/  # 301
```

Yani arada TLS handshake'in ilk paketini okuyan bir cihaz var ve SNI'da Discord'u görünce paketi drop ediyor. İkinci katman bu, yani DPI.

GoodbyeDPI bu ikinci katmanı atlatıyor ama sadece Windows'ta çalışıyor. Linux'ta aynı işi zapret yaptığı için Pi'ye onu kurduk.

## zapret ve tutan strateji

zapret'in binary'leri GitHub release'lerinde var. İndirdikten sonra dosyaların checksum'larını yayınlanan SHA-256 listesiyle karşılaştırdık.

```bash
V=v72.13
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/zapret-$V.tar.gz
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/sha256sum.txt
tar xzf zapret-$V.tar.gz
grep linux-arm64/ sha256sum.txt | sha256sum -c -
sudo mkdir -p /opt/zapret && sudo cp -a zapret-$V/. /opt/zapret/
```

zapret'in içinde işi yapan araç `nfqws`. Giden paketleri DPI'ın anlayamayacağı şekilde değiştiriyor, bunun için bir sürü farklı strateji var ve hangisinin tutacağı operatöre göre değişiyor. Biz beş tane denedik, sadece sonuncusu tuttu.

| Strateji | Sonuç |
|---|---|
| `multisplit` | 0,2 saniyede kesildi |
| `multidisorder` | 0,2 saniyede kesildi |
| `fake`, TTL 3 | timeout |
| `fake` + `multisplit`, TTL 3 | 0,2 saniyede kesildi |
| `fake`, `md5sig` | açıldı |

![nfqws'in fake paketi önden yollayıp gerçek paketi arkasından geçirmesi](./05-sahte-paket.png)

Tutan stratejide nfqws gerçek handshake paketinden önce fake bir paket yolluyor ve bu pakete TCP MD5 signature option'ı ekliyor. DPI fake pakete bakıp bağlantıyı zararsız sayıyor. Discord'un server'ı ise MD5 option'ını beklemediği için o paketi drop ediyor ve arkadan gelen gerçek paketle handshake normal şekilde tamamlanıyor.

Bu sonuç benim hattım için geçerli, başka operatörde (belki aynı operatörün başka santralinde bile) farklı bir strateji tutabilir. zapret'in içindeki `blockcheck.sh` bu denemeleri otomatik yapıyor.

## İlk plan: Pi'yi gateway yapmak

PS5'te sadece Discord trafiğini başka bir yere gönderecek bir ayar yok, tek bir gateway giriliyor. Pi'yi gateway yaparsam PS5'in bütün trafiği Pi'nin 2,4 GHz WiFi'ından geçecek ve oyun download'ları da o hıza düşecekti, bunu istemiyordum.

nfqws'in değiştirmesi gereken paketler sadece PS5'ten çıkanlar olduğu için şunu denedik: Pi'yi NAT yapmayan bir router olarak kurarsak giden paketler Pi'den geçecek, gelen paketler ise modemden PS5'e direkt dönecekti. Böylece download hızının etkilenmemesini bekliyorduk.

![İlk planda giden paketlerin Pi üzerinden, gelen paketlerin doğrudan modemden geçmesi](./03-ilk-plan.png)

Önce PS5 yerine Mac ile test ettik.

| | Doğrudan modem | Pi üzerinden |
|---|---|---|
| Ping | 50 ms | 52-53 ms |
| Download | 389 Mbps | 32 KB indi, durdu |
| Upload | 38 Mbps | 31-34 Mbps |
| Discord | açılmıyor | açılıyor |

Discord açıldı, ping ve upload da neredeyse aynı kaldı ama download 32 KB'tan sonra durdu ve on saniye beklememize rağmen devam etmedi.

Sebebinden emin değilim. Tahminim, modemin bir bağlantının gidiş paketlerini bir cihazdan, dönüş paketlerini başka bir cihazdan görünce ACK'leri geçersiz sayıp drop etmesi. Üstüne gitmedik çünkü o sırada daha basit bir fikir çıkmıştı.

## Çalışan plan: sadece DNS'i değiştirmek

İkinci fikirde PS5'in gateway'i modem olarak kalıyor, sadece DNS olarak Pi'yi giriyoruz. Pi, Discord domain'leri sorulduğunda kendi IP'sini dönüyor, PS5'ten gelen bağlantıyı da DPI'ı atlatarak Discord'a aktarıyor. Discord dışındaki trafik Pi'ye hiç gelmiyor.

![Çalışan planda DNS, Discord ve diğer trafiğin izlediği üç ayrı yol](./04-calisan-plan.png)

Pi'de üç şey çalışıyor: dnsmasq, nginx ve nfqws. İlk ikisi apt'den kuruluyor.

```bash
sudo apt install -y --no-install-recommends nginx-light libnginx-mod-stream dnsmasq
```

Discord'un domain'lerini tek bir dosyada tuttuk, üçü de listeyi oradan okuyor.

```
# /opt/ps5gw/discord-hosts.txt
discord.com
discordapp.com
discord.gg
discordapp.net
discord.media
discordcdn.com
discord.dev
discord.new
discord.gift
discord.gifts
discord.co
discord.app
discord.store
discord.design
discord.tools
discordstatus.com
discordapp.io
discordsays.com
discordactivities.com
dis.gd
```

dnsmasq, listedeki domain'lerden biri sorulunca Pi'nin IP'sini dönüyor, diğer bütün query'leri eskisi gibi modemin DNS'ine forward ediyor.

```bash
{
  echo "interface=wlan0"
  echo "bind-dynamic"
  echo "no-resolv"
  echo "server=192.168.1.1"
  while read -r d; do
    echo "address=/$d/192.168.1.250"
    echo "local=/$d/"
  done < /opt/ps5gw/discord-hosts.txt
} | sudo tee /etc/dnsmasq.d/ps5gw.conf
```

`local=` satırlarını sonradan ekledik. Onlar olmadan dnsmasq aynı domain'lerin IPv6 query'lerini modeme forward ediyordu ve Superonline onlara da sahte IP dönüyor.

Böylece PS5 Discord'a bağlandığını düşünerek Pi'deki nginx'e bağlanıyor. nginx TLS'i decrypt etmiyor (zaten edemez), sadece handshake'teki SNI'ı okuyup bağlantıyı o domain'in gerçek IP'sine proxy'liyor.

```nginx
# /etc/nginx/nginx.conf
user www-data;
worker_processes 1;
pid /run/nginx.pid;
include /etc/nginx/modules-enabled/*.conf;

events { worker_connections 512; }

stream {
    # Gerçek IP'ler 1.1.1.1'den gelmeli, yandaki dnsmasq'tan değil
    resolver 1.1.1.1 1.0.0.1 valid=300s ipv6=off;

    map $ssl_preread_server_name $hedef {
        hostnames;
        default        127.0.0.1:9;   # Discord değilse reddet
        .discord.com   $ssl_preread_server_name:$server_port;
        .discord.gg    $ssl_preread_server_name:$server_port;
        .discord.media $ssl_preread_server_name:$server_port;
        # listedeki öbür domain'ler de aynı şekilde
    }

    server {
        listen 443;
        listen 2053;
        listen 2083;
        listen 2087;
        listen 2096;
        listen 8443;
        ssl_preread on;
        proxy_connect_timeout 10s;
        proxy_timeout 30m;
        proxy_pass $hedef;
    }
}
```

nginx'in resolver'ı 1.1.1.1 olmak zorunda, çünkü yanındaki dnsmasq'a sorarsa Pi'nin IP'sini alıp kendine bağlanır.

Pi'den Discord'a çıkan bağlantılar hala DPI'dan geçtiği için nfqws fake paketi burada ekliyor. Hangi paketlerin nfqws'e gideceğini bir nftables rule'u belirliyor.

```
# /opt/ps5gw/rules.nft
table ip ps5gw {
  chain post {
    type filter hook postrouting priority mangle; policy accept;
    oifname "wlan0" meta mark & 0x40000000 == 0 tcp dport { 443, 2053, 2083, 2087, 2096, 8443 } @ih,0,8 0x16 queue num 200 bypass
  }
}
```

`@ih,0,8 0x16` kısmı TCP payload'ının ilk byte'ı 0x16 olan paketleri, yani TLS handshake'lerini seçiyor, diğer trafik nfqws'e gitmiyor. Sondaki `bypass` ise nfqws crash olursa trafiğin kesilmemesi için.

nfqws'i ve rule'u boot'ta başlatan systemd servisi de şöyle.

```ini
# /etc/systemd/system/ps5gw.service
[Unit]
Description=PS5 Discord DPI bypass (zapret nfqws)
After=network-online.target
Wants=network-online.target

[Service]
ExecStartPre=-/usr/sbin/nft delete table ip ps5gw
ExecStartPre=/usr/sbin/nft -f /opt/ps5gw/rules.nft
ExecStart=/opt/zapret/binaries/linux-arm64/nfqws --qnum=200 --hostlist=/opt/ps5gw/discord-hosts.txt --dpi-desync=fake --dpi-desync-fooling=md5sig
ExecStopPost=-/usr/sbin/nft delete table ip ps5gw
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now ps5gw nginx dnsmasq
```

PS5'e geçmeden önce aynı network'teki başka bir bilgisayardan test etmekte fayda var. Aşağıdaki komut 200 dönüyorsa Pi tarafı çalışıyor.

```bash
curl -s -o /dev/null -w "%{http_code}\n" --resolve discord.com:443:192.168.1.250 https://discord.com/
```

PS5'te Ayarlar, Ağ, Ayarlar, İnternet Bağlantısını Kur yolundan kullandığın bağlantının Gelişmiş Ayarlar'ına giriyorsun. DNS Ayarları'nı Manuel yapıp Birincil DNS'e 192.168.1.250 yazman yeterli.

## Sonradan çıkan sorunlar

PS5'te Discord'a giriş yapınca server'lar geldi ama sesli sohbete girdiğimde ekran "katılınıyor"da kaldı. Discord voice server'a 443'ten değil, Cloudflare'in diğer HTTPS portlarından bağlanıyormuş, PS5'in gitmeye çalıştığı adres `c-fra08-….discord.media:2053` çıktı. nginx'e ve nftables rule'una 2053, 2083, 2087, 2096 ve 8443'ü ekledik, yukarıdaki dosyalarda bu portlar o yüzden var.

Pi'de WiFi power save'i de kapattık çünkü delay'i artırıyordu.

```bash
printf "[connection]\nwifi.powersave = 2\n" | sudo tee /etc/NetworkManager/conf.d/wifi-powersave-off.conf
```

Bir sorun da ikincil DNS'ten çıktı. PS5'te Birincil DNS'e Pi'yi, İkincil DNS'e 1.1.1.1'i yazmıştım. Pi'deki loglara baktığımızda PS5'ten toplam beş query geldiğini ve hiçbirinin Discord için olmadığını gördük. Büyük ihtimalle PS5 Discord'u 1.1.1.1'e soruyor, gerçek IP'yi alıp direkt gidiyor ve engele takılıyordu. PS5'i restart edince düzeldi. Pi kapanırsa oyunlar çalışmaya devam etsin diye İkincil DNS'i 1.1.1.1 olarak bıraktım.

## Son durum

Şu an seste delay ya da kesilme yok, oyundaki ping de eskisiyle aynı. Sesli sohbetteyken Pi'ye baktığımızda PS5'ten dört açık bağlantı vardı ve Pi'den geçen trafik 20 kbit/s civarındaydı, yani Pi neredeyse boşta duruyor. Oyun, download ve PSN trafiği Pi'ye gelmiyor (Pi'de IP forwarding kapalı olduğu için gelemez de), ses de UDP ile PS5'ten direkt Discord'a gidiyor.

Eksik tarafları da var. Pi modemin yanında durmak zorunda ve kapanırsa Discord da gidiyor. Discord'un mesaj ve dosya hızı Pi'nin WiFi'ına bağlı, küçük bir dosyada 11 Mbps ölçtük ki mesajlaşmaya yetiyor. Strateji de operatöre göre değişiyor, Superonline'da tutan `md5sig` başka hatta tutmayabilir.

Config dosyalarının ve kodların hepsi GitHub'da: [BerkayClik/ps5-discord-pi-zero](https://github.com/BerkayClik/ps5-discord-pi-zero).

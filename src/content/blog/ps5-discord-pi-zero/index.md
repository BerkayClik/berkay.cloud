---
title: "PS5’te Discord nasıl açılır?"
description: "Türkiye'de engelli olan Discord'u PS5'te açmak için modemin yanına bir Raspberry Pi Zero 2 W koyduk. PS5'te sadece DNS değişiyor, oyun trafiği Pi'ye uğramıyor."
pubDate: 2026-11-24
lang: tr
---

PS5'te en büyük derdim, arkadaşlarla her akşam oynadığımız NBA 2K27 geceleri. Kendimizi öyle bir min-max noktasında bulduk ki PS'in sohbetindeki delay bile bizi rahatsız etmeye başladı :D Discord'a geçelim dedik. Discord da Türkiye'de engelli tabii.

Bilgisayarda olay basit, GoodbyeDPI'ı açıyorsun, tamam. PS5'te öyle bir şey yok. Program kuramıyorsun, VPN ayarı yok, elinde ağ ayarlarındaki üç beş kutucuk var, o kadar.

Bir akşamda hallettik ama öyle dümdüz gitmedi. Pi açılmadı, açılınca WiFi'yi bulamadı, kağıt üstünde süper duran plan ilk ölçümde yattı... Hepsini sırasıyla yazdım, saçmaladığım yerler dahil. Aynısını kurmak isteyen olur diye komutları ve ayar dosyalarını da koydum.

Bu arada işin çoğunu Claude Code yaptı. Pi'ye SSH'la o girdi, komutları o yazdı, ölçümleri o aldı. Ben kablo taktım, ışık saydım, PS5'in ayarlarıyla uğraştım, ekranda ne görüyorsam onu söyledim.

## Önce modemi kurcalayayım dedim

Modem TP-Link EX530v, hat Turkcell Superonline. İlk aklıma gelen modemin kendisiydi. OpenWrt atarım, zapret'i oraya kurarım, bütün ev kurtulur diye düşündüm.

Olmuyor. EX530v OpenWrt'nin sitesinde geçiyor ama resmi destek yok, indirilecek hazır imaj da yok. Kutuyu açacaksın, karttaki seri porta kablo bağlayacaksın, bir adım ters giderse modem bir daha açılmayabiliyor. Modem de benim değil üstelik, operatörün.

O işe hiç girmedim. Evde daha önce kurduğum bir Raspberry Pi Zero 2 W vardı, onu çıkardım.

## Pi açılmadı

Fişe taktım, yeşil ışık yanıp sönüyor, Pi ağda yok. Meğer o yanıp sönme hata koduymuş, saymam gerekiyormuş. Önce yedi sekiz dedim. Sonra yedincisi uzun yanıyor gibi geldi. En son hepsinin kısa olduğuna karar verdim. Yedi kısa yanıp sönme "kernel bulunamadı" demekmiş, yani SD karttaki sistem gitmiş, kartı baştan yazmak lazım.

Güzel de, bende M4 MacBook Air var. SD kart yuvası yok, kart okuyucum da yok.

İşte burada hoş bir numara öğrendim. Pi Zero, SD kartı takılı değilken USB'den açılmayı deniyor. Raspberry Pi'nin `rpiboot` aracıyla o haldeki Pi'yi kart okuyucuya çevirebiliyorsun.

![Pi Zero 2 W'nin portları ve kart okuyucu olmadan SD kartı Mac'e bağlamanın adımları](./02-pi-portlari.png)

```bash
brew install libusb pkg-config
git clone --depth=1 https://github.com/raspberrypi/usbboot
cd usbboot && make
./rpiboot -d mass-storage-gadget
```

Kart Mac'te disk gibi açılınca Raspberry Pi Imager'da şunları seçtim.

- Cihaz: Raspberry Pi Zero 2 W
- Sistem: Raspberry Pi OS Lite (64-bit)
- Bilgisayar adı: `pizero`
- WiFi: evin 2,4 GHz ağının adı ve şifresi, ülke TR
- SSH: açık

## Pi açıldı, bu sefer WiFi'ye bağlanmadı

Kartı yazdım, Pi'yi prize taktım, bekliyoruz. Yedi dakika oldu, Pi yine yok.

Zero 2 W sadece 2,4 GHz görüyor. Bizim modemde 2,4 ile 5 GHz tek ağ adı altındaymış, ben arayüze bakıp 2,4 kapalı sandım. Değilmiş. Neyse, ikisini ayırıp ayrı adlar verdik, Pi'nin fişini çekip taktım, bir dakika sonra ağdaydı.

Hangisi işe yaradı, ayırmak mı, fişi çekmek mi, hiçbir fikrim yok. İkisini aynı anda yaptık çünkü.

Gerisi kolaydı. Mac'in SSH anahtarını Pi'ye kopyaladım, Pi'ye de sabit bir adres verdik.

```bash
ssh-copy-id kullanici@192.168.1.9

# Pi'de: bağlantının adını "nmcli con show" ile bulabilirsin
sudo nmcli con mod "BAGLANTI_ADI" ipv4.method manual \
  ipv4.addresses 192.168.1.250/24 ipv4.gateway 192.168.1.1 ipv4.dns 1.1.1.1
```

192.168.1.250'yi "modem buraya kadar dağıtmaz herhalde" diye seçmiştik. Sonradan baktık, modem 192.168.1.2'den 254'e kadar dağıtıyormuş. İyi ki bakmışız. Modemin arayüzünden o adresi Pi'ye ayırdık, başka cihaza gitmesin diye.

## Engel iki katmanlı

Kuruluma dalmadan önce engel nasıl çalışıyor, ona baktık.

![Superonline'ın Discord'u DNS ve DPI ile iki katmanda engellemesi](./01-engel.png)

Birinci katman DNS. Modemin DNS'ine `discord.com`'u soruyorsun, Discord'un adresini vermiyor, alakasız bir adres veriyor.

```bash
dig +short discord.com @192.168.1.1   # 195.175.254.2
dig +short discord.com @1.1.1.1       # 162.159.x.x, gerçek adresler
```

DNS'i değiştirince bitse keşke. Gerçek adrese bağlanmayı deniyorsun, bağlantı zaman aşımına uğruyor. Aynı IP'ye bu sefer `cloudflare.com` adıyla gidiyorsun, cevap geliyor.

```bash
# Aynı IP, iki ayrı sunucu adı
curl -m 8 --resolve discord.com:443:162.159.137.232 https://discord.com/          # zaman aşımı
curl -m 8 -k --resolve cloudflare.com:443:162.159.137.232 https://cloudflare.com/  # 301
```

Yani yolun üstünde bir cihaz oturmuş, TLS el sıkışmasının ilk paketini okuyor, içinde Discord'un adını görünce bağlantıyı yutuyor. İkinci katman bu, adı DPI.

GoodbyeDPI tam bu ikinci katmanı kandırıyor ama sadece Windows'ta çalışıyor. Linux'taki muadili zapret, Pi'ye onu kurduk.

## Zapret'i kurup doğru yöntemi bulmak

Zapret'in derlenmiş hali GitHub'da duruyor. İndirdik, içinden çıkan dosyalar yayınlanan SHA-256 listesiyle tutuyor mu diye de baktık.

```bash
V=v72.13
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/zapret-$V.tar.gz
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/sha256sum.txt
tar xzf zapret-$V.tar.gz
grep linux-arm64/ sha256sum.txt | sha256sum -c -
sudo mkdir -p /opt/zapret && sudo cp -a zapret-$V/. /opt/zapret/
```

İşi yapan araç `nfqws`. Giden paketlerle oynuyor. Oynamanın da bir sürü yolu var, hangisi tutacak, o operatörüne bağlı. Biz beş tane denedik, dördü patladı.

| Yöntem | Sonuç |
|---|---|
| `multisplit` | 0,2 saniyede kesildi |
| `multidisorder` | 0,2 saniyede kesildi |
| `fake`, TTL 3 | zaman aşımı |
| `fake` + `multisplit`, TTL 3 | 0,2 saniyede kesildi |
| `fake`, `md5sig` | açıldı |

![nfqws'in sahte paketi önden yollayıp gerçek paketi arkasından geçirmesi](./05-sahte-paket.png)

Tutan yöntemde nfqws gerçek el sıkışma paketinden önce sahte bir paket yolluyor. Sahte pakette TCP MD5 imzası diye bir seçenek var. Aradaki DPI cihazı sahteye bakıp "bunda bir şey yok" diyor, Discord'un sunucusu o paketi çöpe atıyor, arkadan gelen gerçek paket de yoluna devam ediyor.

Bu benim hattımda böyle. Başka operatörde, hatta belki aynı operatörün başka santralinde bambaşka bir yöntem tutabilir. Zapret'in içinden çıkan `blockcheck.sh` bu deneme işini senin yerine yapıyor.

## İlk plan ilk ölçümde çöktü

PS5'te "sadece Discord şuradan gitsin" diye bir ayar yok, ağ geçidi tek. Pi'yi ağ geçidi yapsam PS5'in bütün trafiği Pi'nin 2,4 GHz WiFi'ından geçecek, oyun indirmeleri de o hıza düşecekti. Hiç istemediğim şey.

Bir kurnazlık düşündük. nfqws'in dokunması gereken paketler sadece PS5'ten çıkanlar. Pi'yi NAT'sız yönlendirici yaparsak giden paketler Pi'den geçer, gelenler modemden PS5'e doğrudan döner, indirme hızı da yerinde kalır dedik. Kağıt üstünde çok güzeldi.

![İlk planda giden paketlerin Pi üzerinden, gelen paketlerin doğrudan modemden geçmesi](./03-ilk-plan.png)

PS5'in yerine Mac'i koyup ölçtük.

| | Doğrudan modem | Pi üzerinden |
|---|---|---|
| Ping | 50 ms | 52-53 ms |
| İndirme | 389 Mbps | 32 KB indi, durdu |
| Yükleme | 38 Mbps | 31-34 Mbps |
| Discord | açılmıyor | açılıyor |

Discord açıldı, ping yerinde, yükleme de idare eder. İndirme ise 32 kilobayt indi ve durdu. On saniye bekledik, tek bayt gelmedi.

Neden, tam bilmiyorum. Tahminimce modem, bir bağlantının gidişini bir cihazdan, dönüşünü başka bir cihazdan görünce onay paketlerini geçersiz sayıp atıyor. Üstüne gitmedik, o sırada daha iyi bir fikir çıkmıştı zaten.

## Çalışan planda PS5'te bir tek DNS değişiyor

İkinci fikir daha sade. PS5'in ağ geçidi yine modem, ona dokunmuyoruz. Tek değişen DNS, o da Pi'yi gösteriyor. Pi Discord'un adlarını kendine çekiyor, gelen bağlantıyı engelden geçirip Discord'a taşıyor. Geri kalan hiçbir şey Pi'ye uğramıyor.

![Çalışan planda DNS, Discord ve diğer trafiğin izlediği üç ayrı yol](./04-calisan-plan.png)

Pi'de üç parça çalışıyor. Önce paketler.

```bash
sudo apt install -y --no-install-recommends nginx-light libnginx-mod-stream dnsmasq
```

Discord'un alan adlarını tek dosyada tuttuk, üç parça da oradan okuyor.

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

İlk parça dnsmasq. Discord'un adlarından biri sorulunca "o benim" deyip Pi'nin adresini veriyor, geri kalan bütün sorguları eskisi gibi modeme paslıyor.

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

`local=` satırlarını sonradan ekledik. Onlar yokken dnsmasq aynı adların IPv6 sorgusunu modeme paslıyordu, Superonline ona da sahte adres dönüyor.

PS5 böylece Discord'a gittiğini sanıp Pi'ye bağlanıyor. Orada nginx bekliyor. TLS'i çözmüyor, çözemez de. El sıkışmadaki sunucu adını okuyup bağlantıyı o adın gerçek adresine aktarıyor, o kadar.

```nginx
# /etc/nginx/nginx.conf
user www-data;
worker_processes 1;
pid /run/nginx.pid;
include /etc/nginx/modules-enabled/*.conf;

events { worker_connections 512; }

stream {
    # Gerçek adresler 1.1.1.1'den gelmeli, yandaki dnsmasq'tan değil
    resolver 1.1.1.1 1.0.0.1 valid=300s ipv6=off;

    map $ssl_preread_server_name $hedef {
        hostnames;
        default        127.0.0.1:9;   # Discord değilse reddet
        .discord.com   $ssl_preread_server_name:$server_port;
        .discord.gg    $ssl_preread_server_name:$server_port;
        .discord.media $ssl_preread_server_name:$server_port;
        # listedeki öbür adlar da aynı şekilde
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

nginx gerçek adresi 1.1.1.1'den öğrenmek zorunda. Yandaki dnsmasq'a sorarsa Pi'nin adresini alır, dönüp kendine bağlanır.

Üçüncü parça nfqws. Pi'den çıkan bağlantılar hala DPI'dan geçiyor, sahte paket işi burada devreye giriyor. Hangi paketin nfqws'e gideceğini bir nftables kuralı seçiyor.

```
# /opt/ps5gw/rules.nft
table ip ps5gw {
  chain post {
    type filter hook postrouting priority mangle; policy accept;
    oifname "wlan0" meta mark & 0x40000000 == 0 tcp dport { 443, 2053, 2083, 2087, 2096, 8443 } @ih,0,8 0x16 queue num 200 bypass
  }
}
```

`@ih,0,8 0x16` TCP yükünün ilk baytı 0x16 olan paketleri ayırıyor, bunlar TLS el sıkışmaları. Geri kalan trafik nfqws'e uğramıyor. Sondaki `bypass` nfqws çökerse trafik kesilmesin diye var.

Hepsini açılışta kendiliğinden başlatan servis de şu.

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

PS5'e dokunmadan önce başka bir bilgisayardan bir dene. 200 dönüyorsa Pi işini yapıyor.

```bash
curl -s -o /dev/null -w "%{http_code}\n" --resolve discord.com:443:192.168.1.250 https://discord.com/
```

PS5 tarafı bir dakika sürüyor. Ayarlar, Ağ, Ayarlar, İnternet Bağlantısını Kur, kullandığın bağlantının Gelişmiş Ayarlar'ı. DNS'i Manuel yapıp birincile 192.168.1.250 yazıyorsun.

## Takıldığımız yerler

Giriş yaptım, sunucular geldi, tamam dedim. Sesli sohbete girdim, ekran "katılınıyor"da kaldı.

Sesli sohbet 443'ten gitmiyormuş. Discord ses sunucusuna Cloudflare'in öbür HTTPS portlarından bağlanıyor, PS5'in gittiği adres `c-fra08-….discord.media:2053` çıktı. nginx'e ve nftables kuralına 2053, 2083, 2087, 2096 ve 8443'ü ekledik. Yukarıdaki dosyalarda o portların durması bundan.

WiFi güç tasarrufunu da kapattık, gecikmeyi artırıyordu.

```bash
printf "[connection]\nwifi.powersave = 2\n" | sudo tee /etc/NetworkManager/conf.d/wifi-powersave-off.conf
```

Bir de ikincil DNS meselesi var. PS5'te birincile Pi'yi, ikincile 1.1.1.1'i yazmıştım. Loglara baktık, PS5'ten Pi'ye topu topu beş sorgu gelmiş, hiçbiri Discord için değil. Büyük ihtimalle PS5 Discord'u 1.1.1.1'e soruyor, gerçek adresi alıp doğrudan gidiyor ve engele takılıyordu. PS5'i yeniden başlattım, düzeldi. İkincil DNS hala 1.1.1.1, Pi bir gün kapanırsa oyunlar çalışmaya devam etsin diye öyle bıraktım.

## Şimdi ne durumda

Seste gecikme yok, kesilme yok, oyunda ping de aynı. Her şey süper.

Sesli sohbetteyken Pi'ye baktık. PS5'ten dört açık bağlantı vardı, Pi'nin taşıdığı trafik 20 kbit/s civarındaydı. Oyun, indirme, PSN, hiçbiri Pi'ye uğramıyor. Uğrayamaz da, Pi'de yönlendirme kapalı. Sesin kendisi de UDP ile doğrudan Discord'a gidiyor.

Eksikleri var tabii. Pi modemin yanında durmak zorunda, kapanırsa Discord da gidiyor. Discord'un kendi hızı Pi'nin WiFi'ına bağlı, küçük bir dosyada 11 Mbps ölçtük, mesajlaşmaya yetiyor. Yöntem de operatöre göre değişiyor, Superonline'da tutan `md5sig` başka hatta tutmayabilir.

Pi de bütün bunları yaparken neredeyse boşta yatıyor.

Ayar dosyalarının ve kodların hepsi GitHub'da: [BerkayClik/ps5-discord-pi-zero](https://github.com/BerkayClik/ps5-discord-pi-zero).

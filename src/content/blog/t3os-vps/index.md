---
title: "t3os VPS'e nasıl kurulur?"
description: "t3os'un README'sinde VPS'te çalışmadığı yazıyor. Installer'daki DHCP ayarını static IP ile değiştirip ISO'yu yeniden build ettik ve kiralık bir sunucuya kurduk."
pubDate: 2026-12-31
lang: tr
---

Kod yazan agent'larım kiralık bir sunucuda çalışıyor. Theo'nun agent'lar için hazırladığı t3os'u da hep oraya kurmak istiyordum. Sunucuyu aldığım firmanın paneli de kendi ISO'nu boot etmene izin veriyor.

Ama t3os'un README'sinde açık açık "No VPS" yazıyor. Yav bunu bir şekil yaparız dedim, uğraşa uğraşa kurduk. Neyi değiştirdiğimizi ve nerelerde takıldığımızı aşağıda sırayla yazdım.

İşin çoğunu Claude Code yaptı. ISO'yu değiştirip build eden de, kurulumdan sonra sunucuyu eski haline getiren de oydu. Ben panelden ISO'yu bağlayıp web console'dan kurulumu başlattım, takıldığım ekranların screenshot'ını da ona attım.

## t3os nedir

t3os, boşta duran bir PC'yi coding agent'lara bırakmak için yapılmış. README'sinde de yazdığı gibi yeni bir Linux distro'su sayılmaz. Normal Ubuntu 26.04 Server kuruluyor, üstüne Claude Code, Codex, T3 Code ve agent'ların ihtiyaç duyduğu ayarlar geliyor. Başına sen geçmiyorsun, işi verdiğin agent kullanıyor.

Çözmeye çalıştığı dert, agent'ın normal bir bilgisayarda sürekli bir şeylere takılması. Mesela `sudo` şifre sorunca agent orada kalıyor ve senin SSH ile bağlanıp şifreyi yazman gerekiyor. Benimkiler de eski sistemde bana credential falan soruyordu. Screenshot almak ya da browser açmak istediğinde de izinlere takılabiliyor. t3os'ta `sudo` şifresiz, araçların çoğu da hazır geliyor, eksik olanı agent kendisi kurabiliyor.

Bunun karşılığında agent makinede her şeyi değiştirebiliyor. O yüzden README, içinde başka işin olmayan ayrı bir makineye kurmanı söylüyor. SSH'a sadece key ile girilebiliyor ve firewall internetten gelen diğer bağlantıları reddediyor.

## README neden "No VPS" diyor

t3os'un installer'ı IP adresini DHCP'den bekliyor. Evdeki bir PC'de bu adresi modem veriyor, kiralık sunucuların çoğunda ise IP static ve DHCP yok. README'ye göre bu durumda ilk boot sonsuza kadar bekliyor.

![DHCP bekleyen installer'ın static IP'li sunucuda takılması ve IP'yi ISO'nun içine yazınca network'e çıkması](./01-dhcp-static.png)

İkinci bir şart da VPS firmasının kendi ISO'nu boot etmene izin vermesi. Mesela DigitalOcean'da bu yok. Orada deneyen biri, hazır Ubuntu'yu yerinde t3os'a çeviren bir script yazıp [sonuçlarını paylaşmış](https://github.com/pingdotgg/t3os/discussions/344). Bizim panel ISO kabul ettiği için installer'ın kendisini kullanabildik.

## ISO'da değiştirdiğimiz iki yer

t3os açık kaynak ve ISO'yu kendin build ediyorsun, yani değiştirmek için ayrı bir şey kurmaya gerek yok. Buradakiler 0.0.8 sürümüne göre.

İlki `stick/late.sh`. Bu script kurulumun sonunda diske bir netplan dosyası yazıyor ve o dosyada DHCP açık geliyor. Onun yerine sunucunun static ayarını yazdırdık.

```yaml
network:
  version: 2
  ethernets:
    id0:
      match:
        macaddress: "xx:xx:xx:xx:xx:xx"
      set-name: eth0
      dhcp4: false
      addresses: ["203.0.113.10/24"]
      nameservers:
        addresses: [1.1.1.1, 8.8.8.8]
      routes:
        - to: default
          via: 203.0.113.1
```

Buradaki adresler örnek, kendi değerlerini sunucuda o an çalışan sistemin `/etc/netplan/` klasöründe bulabilirsin. Network kartını isminden değil MAC adresinden eşleştirmek önemli, çünkü kartın ismi yeni sistemde değişebiliyor.

İkincisi disk. t3os 120 GB'lık diskin yarısını `/` için ayırıp bir kısmını da swap yapınca `/home`'a 44 GB civarı kalıyor. Bizde repo'lar ve build çıktıları `/home`'da durduğu için bu yetmeyecekti. `storage.sh` içindeki `storage()` fonksiyonunu değiştirip tek bir büyük volume ve 4 GB swap yaptık. Diskin büyükse bu değişikliğe gerek yok.

## Önce QEMU'da denemek

Sunucuyu silip sonra network'ün gelmediğini görmek istemediğimiz için ISO'yu önce QEMU'da kurduk. Sanal makineye gerçek sunucunun IP'sini ve MAC adresini verdik. QEMU'nun user-mode network'ünde bu adres sadece sanal makinenin içinde geçerli olduğu için gerçek sunucuyla çakışmıyor. Böylece ISO'yu hiç değiştirmeden deneyebiliyorsun.

Sunucuda KVM olmadığı için emulation epey yavaştı ama kurulum bitti, sanal makine static IP ile açıldı ve SSH çalıştı. Gerçek sunucunun disk controller'ı QEMU'da olmadığı için o kısmı deneyemedik, driver'ın image'ın içinde olduğuna bakıp devam ettik.

## ISO'yu panele vermek

Panel dosya değil link istiyor, yani 4,1 GB'lık ISO'nun bir yerden indirilebilmesi lazım. Yükleyecek ayrı bir yer aramadık, ISO'yu birazdan sileceğimiz sunucunun kendisinden verdik. Panel dosyayı 7 dakikada indirip kendi tarafına kopyaladı, o yüzden sunucunun sonradan silinmesi sorun olmuyor.

![ISO'nun sunucudan panele inmesi, sonra panelden aynı sunucuya bağlanıp diski silmesi](./02-iso-yolu.png)

İlk linki panel kabul etmedi, sadece 80 ve 443 portlarına izin veriyormuş. 443 için sertifika da gerekiyordu. Domain bağlamakla uğraşmamak için sslip.io kullandık. `203-0-113-10.sslip.io` gibi bir isim otomatik olarak içindeki IP'ye gidiyor ve Let's Encrypt bu isme normal şekilde sertifika veriyor.

Sertifikayı aldıktan sonra loglara tanımadığımız bir sürü istek düştü. Let's Encrypt'in verdiği her sertifika herkese açık bir listede yayınlandığı için botlar yeni isimleri oradan bulup tarıyor. ISO tahmin edilemeyecek bir path'te durduğundan hepsi 404 aldı. Sen de yapacaksan ISO'nun linkini kimseyle paylaşma, çünkü içinde sunucunun network ayarları ve kullanıcının password hash'i var.

## Kurulum

ISO'yu bağlayıp sunucuyu restart edince boot menüsü geliyor. Disk boş değilse kurulumu başlatmak için bu menüden ERASE'i seçmek gerekiyor ve menü 5 saniye sonra kendi kendine üstteki seçenekle devam ediyor. Web console'dan bakarken ben bunu iki kere kaçırdım. İkisinde de "disk boş değil" ekranında kaldı ve hiçbir şey silinmedi. Üçüncüde restart'tan itibaren durmadan aşağı ok tuşuna basınca oldu.

ERASE'ten yaklaşık 6 dakika sonra sunucu SSH'a cevap verdi, ilk boot'un kalan işleri de 5 dakika sürdü. Bu arada panelden ISO'yu çıkarmayı unutma, yoksa sunucu bir sonraki restart'ta yine installer'dan açılabilir.

## Her şeyi geri koymak

Sunucuyu silmeden önce repo'yu, GitHub'a henüz gitmemiş branch'leri ve commit edilmemiş değişiklikleri Mac'e yedeklemiştik. Yeni sistem SSH'a cevap verdikten 15 dakika sonra branch'ler yerindeydi ve `git fsck` temiz çıktı. Ardından çalıştırdığımız testler de geçti.

t3os'taki `tail`, GNU'nunki yerine Rust ile yazılmış uutils sürümü olduğu için `tail -4` gibi eski yazımları kabul etmiyor. Script'ler bozulmasın diye GNU coreutils'i geri kurduk. Eskiden SSH için farklı bir port kullanıyordum, kurulumdan sonra o da 22'ye döndü.

Aynı gün t3os'un 0.0.9 sürümünü de kurduk. Yeniden kurmak gerekmedi, sistem restart bile istemeden yerinde update oldu.

## Son durum

Sunucu şu an t3os 0.0.9 ile çalışıyor, agent'lar üstünde kod yazmaya devam ediyor. Donanım aynı olduğu için sunucu hızlanmadı, zaten öyle bir beklentim de yoktu. t3os'un farkı agent'ların ihtiyaç duyduğu araçların hazır gelmesi. Uzun vadede işe yarar mı, onu söylemek için henüz erken.

t3os hâlâ alpha ve VPS kurulumu resmi olarak desteklenmiyor. Rollback de olmadığı için bir şey bozulursa ya elle düzeltiyorsun ya baştan kuruyorsun, o yüzden denemeden önce sunucudaki her şeyin yedeğini al.

Denediklerimizi [t3os'un GitHub'ındaki discussion'a](https://github.com/pingdotgg/t3os/discussions/344#discussioncomment-20945900) da yazdık ve static IP'nin normal bir ayar olarak eklenip eklenemeyeceğini sorduk. Eklenirse yukarıdaki ilk değişikliğe gerek kalmayacak.

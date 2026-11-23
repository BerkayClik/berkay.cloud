---
title: "How to unblock Discord on a PS5"
description: "Discord is blocked in Turkey, and a PS5 can't run a DPI bypass tool. A Raspberry Pi Zero 2 W next to the router fixed it: only the PS5's DNS changes, and game traffic never touches the Pi."
pubDate: 2026-11-24
lang: en
---

My biggest problem on the PS5 is the NBA 2K27 nights I play with friends every evening. We've min-maxed the thing so hard that even the delay in PlayStation's own voice chat started to bother us :D So we said, fine, let's move to Discord. And Discord is blocked in Turkey, of course.

On a PC this is easy. You run GoodbyeDPI and you're done. A PS5 has nothing like that. You can't install anything, there's no VPN setting, all you get is a handful of boxes in the network settings.

We sorted it out in one evening, but it was not a straight line. The Pi wouldn't boot, then it booted and couldn't find the WiFi, then the plan that looked great on paper fell over at the first measurement... I wrote all of it down in order, including the parts where I was being dumb. The commands and config files are here too, in case you want to build the same thing.

By the way, Claude Code did most of the work. It was the one SSH'd into the Pi, writing the commands and taking the measurements. I plugged in cables, counted blinks, fiddled with the PS5's settings and reported what was on the screen.

## First I wanted to mess with the router

The router is a TP-Link EX530v and the ISP is Turkcell Superonline. My first thought was the router itself. Flash OpenWrt, install zapret on it, and the whole house is sorted.

No luck. The EX530v shows up on OpenWrt's site but it isn't officially supported and there's no image to download. You'd have to open the case, wire into the serial port on the board, and if one step goes wrong the router may never boot again. It's not even my router, it belongs to the ISP.

I didn't go there. I had a Raspberry Pi Zero 2 W lying around that I'd set up a while ago, so I dug that out.

## The Pi wouldn't boot

I plugged it in. The green light blinks, the Pi is nowhere on the network. Turns out that blinking is an error code and I was supposed to count it. First I said seven or eight. Then the seventh one looked longer to me. In the end I settled on all of them being short. Seven short blinks means "kernel not found", so the system on the SD card was gone and the card needed to be rewritten.

Great, except I have an M4 MacBook Air. No SD card slot, and no card reader either.

This is where I learned a nice trick. With no SD card inserted, a Pi Zero tries to boot over USB. Raspberry Pi's `rpiboot` tool can turn a Pi in that state into a card reader.

![The ports on a Pi Zero 2 W and the steps for mounting its SD card on a Mac without a card reader](./02-pi-ports.png)

```bash
brew install libusb pkg-config
git clone --depth=1 https://github.com/raspberrypi/usbboot
cd usbboot && make
./rpiboot -d mass-storage-gadget
```

Once the card showed up on the Mac as a disk, this is what I picked in Raspberry Pi Imager.

- Device: Raspberry Pi Zero 2 W
- OS: Raspberry Pi OS Lite (64-bit)
- Hostname: `pizero`
- WiFi: the name and password of the 2.4 GHz network at home, country TR
- SSH: on

## The Pi booted, and then it wouldn't join the WiFi

Card written, Pi plugged in, and we wait. Seven minutes later, still no Pi.

The Zero 2 W only sees 2.4 GHz. Our router had 2.4 and 5 GHz under one network name, and when I looked at the admin page I thought 2.4 was switched off. It wasn't. Anyway, we split them into two names, I pulled the Pi's plug and put it back, and a minute later it was on the network.

Which one fixed it, the split or the power cycle? No idea. We did both at the same time.

The rest was easy. I copied the Mac's SSH key over and we gave the Pi a fixed address.

```bash
ssh-copy-id user@192.168.1.9

# On the Pi: "nmcli con show" tells you the connection name
sudo nmcli con mod "CONNECTION_NAME" ipv4.method manual \
  ipv4.addresses 192.168.1.250/24 ipv4.gateway 192.168.1.1 ipv4.dns 1.1.1.1
```

We picked 192.168.1.250 on the theory that "the router surely doesn't hand out addresses that high". Later we checked, and the router hands out everything from 192.168.1.2 to 254. Good thing we looked. We reserved that address for the Pi in the router's admin page so it can't go to another device.

## The block has two layers

Before installing anything, we looked at how the block actually works.

![Superonline blocking Discord in two layers, DNS and DPI](./01-the-block.png)

The first layer is DNS. Ask the router's DNS for `discord.com` and you don't get Discord's address, you get something unrelated.

```bash
dig +short discord.com @192.168.1.1   # 195.175.254.2
dig +short discord.com @1.1.1.1       # 162.159.x.x, the real addresses
```

If only changing DNS were the end of it. Try to connect to the real address and the connection times out. Go to the very same IP under the name `cloudflare.com` and it answers.

```bash
# Same IP, two different server names
curl -m 8 --resolve discord.com:443:162.159.137.232 https://discord.com/          # times out
curl -m 8 -k --resolve cloudflare.com:443:162.159.137.232 https://cloudflare.com/  # 301
```

So there is a box sitting on the path that reads the first packet of the TLS handshake, sees Discord's name in it and swallows the connection. That's the second layer, and its name is DPI.

GoodbyeDPI fools exactly this second layer, but it only runs on Windows. Its Linux counterpart is zapret, so that's what went on the Pi.

## Installing zapret and finding the method that works

Prebuilt zapret binaries are on GitHub. We downloaded them and also checked that the files inside match the published SHA-256 list.

```bash
V=v72.13
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/zapret-$V.tar.gz
curl -sSLO https://github.com/bol-van/zapret/releases/download/$V/sha256sum.txt
tar xzf zapret-$V.tar.gz
grep linux-arm64/ sha256sum.txt | sha256sum -c -
sudo mkdir -p /opt/zapret && sudo cp -a zapret-$V/. /opt/zapret/
```

The tool that does the work is `nfqws`. It tampers with outgoing packets. There are plenty of ways to tamper, and which one works depends on your ISP. We tried five and four of them flopped.

| Method | Result |
|---|---|
| `multisplit` | cut off in 0.2 s |
| `multidisorder` | cut off in 0.2 s |
| `fake`, TTL 3 | timed out |
| `fake` + `multisplit`, TTL 3 | cut off in 0.2 s |
| `fake`, `md5sig` | worked |

![nfqws sending a fake packet first and slipping the real one through behind it](./05-fake-packet.png)

In the method that works, nfqws sends a fake packet ahead of the real handshake packet. The fake one carries an option called a TCP MD5 signature. The DPI box looks at the fake and goes "nothing to see here", Discord's server throws that packet in the bin, and the real packet coming up behind it goes on its way.

That's how it is on my line. On another ISP, maybe even at another exchange of the same ISP, a completely different method might be the one. zapret ships with `blockcheck.sh`, which does this trial and error for you.

## The first plan died at the first measurement

A PS5 has no setting for "send only Discord over there". There is one gateway. If I made the Pi the gateway, all of the PS5's traffic would go through the Pi's 2.4 GHz WiFi, and game downloads would drop to that speed. Exactly what I didn't want.

So we got clever. The only packets nfqws needs to touch are the ones leaving the PS5. Make the Pi a router without NAT, we said, and outgoing packets pass through the Pi while incoming ones come straight back from the router to the PS5, so download speed stays where it was. It looked lovely on paper.

![In the first plan, outgoing packets go through the Pi and incoming ones come straight from the router](./03-first-plan.png)

We put the Mac in the PS5's place and measured.

| | Straight to the router | Through the Pi |
|---|---|---|
| Ping | 50 ms | 52-53 ms |
| Download | 389 Mbps | 32 KB, then nothing |
| Upload | 38 Mbps | 31-34 Mbps |
| Discord | blocked | works |

Discord opened, ping held, upload was fine. The download got 32 kilobytes and stopped. We waited ten seconds and not one more byte arrived.

Why, I don't know for sure. My guess is that when the router sees one direction of a connection coming from one device and the other direction from a different one, it decides the acknowledgements are invalid and drops them. We didn't chase it, because a better idea had already turned up.

## In the plan that works, the only thing that changes on the PS5 is DNS

The second idea is simpler. The PS5's gateway is still the router and we leave that alone. The only change is DNS, which now points at the Pi. The Pi pulls Discord's names toward itself, takes the connection that arrives, gets it past the block and carries it to Discord. Nothing else ever goes near the Pi.

![The three separate paths in the working plan: DNS, Discord and everything else](./04-working-plan.png)

Three pieces run on the Pi. Packages first.

```bash
sudo apt install -y --no-install-recommends nginx-light libnginx-mod-stream dnsmasq
```

We keep Discord's domains in one file and all three pieces read from it.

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

The first piece is dnsmasq. When someone asks for one of Discord's names it says "that's me" and hands out the Pi's address. Every other query it passes on to the router, same as before.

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

The `local=` lines came later. Without them dnsmasq was passing the IPv6 lookups for those same names on to the router, and Superonline answers those with a fake address too.

So the PS5 connects to the Pi thinking it's talking to Discord. nginx is waiting there. It doesn't decrypt TLS, and it couldn't if it wanted to. It reads the server name in the handshake and forwards the connection to that name's real address, that's all.

```nginx
# /etc/nginx/nginx.conf
user www-data;
worker_processes 1;
pid /run/nginx.pid;
include /etc/nginx/modules-enabled/*.conf;

events { worker_connections 512; }

stream {
    # Real addresses have to come from 1.1.1.1, not from the dnsmasq next door
    resolver 1.1.1.1 1.0.0.1 valid=300s ipv6=off;

    map $ssl_preread_server_name $target {
        hostnames;
        default        127.0.0.1:9;   # not Discord: refuse
        .discord.com   $ssl_preread_server_name:$server_port;
        .discord.gg    $ssl_preread_server_name:$server_port;
        .discord.media $ssl_preread_server_name:$server_port;
        # same again for the other names in the list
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
        proxy_pass $target;
    }
}
```

nginx has to learn the real address from 1.1.1.1. If it asked the dnsmasq next door it would get the Pi's address, turn around and connect to itself.

The third piece is nfqws. Connections leaving the Pi still pass the DPI box, and this is where the fake packet trick comes in. One nftables rule decides which packets go to nfqws.

```
# /opt/ps5gw/rules.nft
table ip ps5gw {
  chain post {
    type filter hook postrouting priority mangle; policy accept;
    oifname "wlan0" meta mark & 0x40000000 == 0 tcp dport { 443, 2053, 2083, 2087, 2096, 8443 } @ih,0,8 0x16 queue num 200 bypass
  }
}
```

`@ih,0,8 0x16` picks out packets whose TCP payload starts with the byte 0x16, which are TLS handshakes. The rest of the traffic never visits nfqws. The `bypass` at the end is there so traffic keeps flowing if nfqws crashes.

And this is the service that starts all of it on boot.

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

Before you touch the PS5, try it from another computer. If this prints 200, the Pi is doing its job.

```bash
curl -s -o /dev/null -w "%{http_code}\n" --resolve discord.com:443:192.168.1.250 https://discord.com/
```

The PS5 side takes a minute. Settings, Network, Settings, Set Up Internet Connection, then Advanced Settings on the connection you use. Set DNS to Manual and type 192.168.1.250 as the primary.

## Where we got stuck

I logged in, my servers showed up, I thought that was it. Then I joined a voice channel and the screen just sat there on "joining".

Voice chat doesn't go over 443, as it turns out. Discord connects to its voice servers on Cloudflare's other HTTPS ports, and the address the PS5 was after turned out to be `c-fra08-….discord.media:2053`. We added 2053, 2083, 2087, 2096 and 8443 to nginx and to the nftables rule. That's why those ports are in the files above.

We also turned off WiFi power saving, which was adding latency.

```bash
printf "[connection]\nwifi.powersave = 2\n" | sudo tee /etc/NetworkManager/conf.d/wifi-powersave-off.conf
```

Then there's the secondary DNS. On the PS5 I had put the Pi as primary and 1.1.1.1 as secondary. We looked at the logs and the PS5 had sent the Pi a grand total of five queries, none of them for Discord. Most likely the PS5 was asking 1.1.1.1 about Discord, getting the real address, going there directly and running into the block. I restarted the PS5 and it sorted itself out. The secondary is still 1.1.1.1. I left it that way so games keep working if the Pi ever goes down.

## Where things stand

No delay in voice, no dropouts, and ping in game is the same. All good.

We checked the Pi while I was in a voice channel. The PS5 had four connections open and the Pi was carrying about 20 kbit/s. Games, downloads, PSN, none of it goes near the Pi. It couldn't anyway, forwarding is off on the Pi. The audio itself goes straight to Discord over UDP as well.

It has its weak spots, sure. The Pi has to sit next to the router, and if it goes down, so does Discord. Discord's own speed depends on the Pi's WiFi. We measured 11 Mbps on a small file, which is plenty for chat. And the method depends on the ISP: `md5sig` works on Superonline and may not work on another line.

Meanwhile the Pi sits there almost idle while doing all of this.

All the config files and code are on GitHub: [BerkayClik/ps5-discord-pi-zero](https://github.com/BerkayClik/ps5-discord-pi-zero).

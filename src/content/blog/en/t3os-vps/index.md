---
title: "How to install t3os on a VPS"
description: "The t3os README says it doesn't work on a VPS. We replaced the installer's DHCP setting with a static IP, rebuilt the ISO and installed it on a rented server."
pubDate: 2026-12-31
lang: en
---

My coding agents run on a rented server, and I had always wanted to put t3os on it, the system Theo made for agents. The panel of the company I rent from also lets you boot your own ISO.

But the t3os README plainly says "No VPS". I figured we'd make it work somehow, and after some fiddling we did. Below is what we changed and where we got stuck, in order.

Claude Code did most of the work. It changed and built the ISO, and it put the server back together after the install. I attached the ISO in the panel, started the install from the web console and sent it screenshots of the screens I got stuck on.

## What t3os is

t3os is made for handing a spare PC over to coding agents. As its README says, it isn't a new Linux distro. It installs normal Ubuntu 26.04 Server and adds Claude Code, Codex, T3 Code and the settings that agents need. You don't sit down at the machine yourself, the agent you gave the work to uses it.

The problem it tries to solve is that agents keep getting stuck on things on a normal computer. When `sudo` asks for a password, for example, the agent stops there and you have to SSH in and type it. Mine kept asking me for credentials and such on the old system too. Taking a screenshot or opening a browser can also run into permission prompts. On t3os `sudo` needs no password and most of the tools are already there, and the agent can install whatever is missing.

The price is that the agent can change anything on the machine, which is why the README tells you to use a separate computer that you don't need for anything else. You can only get in over SSH with a key, and a firewall refuses other new connections from the internet.

## Why the README says "No VPS"

The t3os installer expects to get its IP address over DHCP. On a PC at home the router hands that address out, but most rented servers have a static IP and no DHCP. According to the README, the first boot then waits forever.

![The installer waiting for DHCP on a server with a static IP, and reaching the network once the IP is written into the ISO](./01-dhcp-static.png)

The VPS company also has to let you boot your own ISO. DigitalOcean doesn't, for example. Someone who tried it there wrote a script that converts a stock Ubuntu into t3os in place and [shared the results](https://github.com/pingdotgg/t3os/discussions/344). Our panel accepts ISOs, so we could use the installer itself.

## The two things we changed in the ISO

t3os is open source and you build the ISO yourself, so there is nothing extra to set up before changing it. Everything here is based on version 0.0.8.

The first is `stick/late.sh`. At the end of the install this script writes a netplan file to the disk, and that file has DHCP turned on. We made it write the server's static settings instead.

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

The addresses here are examples. You can find your own values in `/etc/netplan/` on the system the server is running now. It's important to match the network card by MAC address and not by name, because the name can change on the new system.

The second is the disk. On a 120 GB disk t3os gives half to `/` and uses some for swap, which leaves around 44 GB for `/home`. Our repos and build output live in `/home`, so that wasn't going to be enough. We changed the `storage()` function in `storage.sh` to make one big volume and 4 GB of swap. If your disk is large you don't need this change.

## Trying it in QEMU first

We didn't want to wipe the server and then find out that the network wasn't coming up, so we installed the ISO in QEMU first. We gave the virtual machine the real server's IP and MAC address. With QEMU's user-mode network that address only exists inside the virtual machine, so it doesn't clash with the real server and you can test the ISO exactly as it is.

The server has no KVM, so emulation was pretty slow, but the install finished, the virtual machine came up with the static IP and SSH worked. QEMU doesn't have the real server's disk controller, so we couldn't test that part. We checked that the driver was in the image and went ahead.

## Getting the ISO to the panel

The panel wants a link and not a file, so the 4.1 GB ISO has to be downloadable from somewhere. We didn't look for a separate place to upload it and served it from the very server we were about to wipe. The panel downloaded it in 7 minutes and kept its own copy, so it doesn't matter that the server gets erased afterwards.

![The ISO going from the server to the panel, then booting on the same server and erasing its disk](./02-iso-path.png)

The panel rejected our first link, because it turned out to allow only ports 80 and 443. Port 443 also needed a certificate. We used sslip.io so that we wouldn't have to set up a domain. A name like `203-0-113-10.sslip.io` automatically resolves to the IP inside it, and Let's Encrypt issues a certificate for it as usual.

Once we had the certificate, a lot of requests we didn't recognize showed up in the logs. Every certificate from Let's Encrypt is published in a public list, and bots pick new names from there and scan them. The ISO was at a path nobody could guess, so they all got a 404. If you do this too, don't share the link to the ISO with anyone, because it contains the server's network settings and the user's password hash.

## The install

When you attach the ISO and restart the server, you get a boot menu. If the disk isn't empty you have to pick ERASE in this menu to start the install, and after 5 seconds the menu goes ahead with the top option by itself. Watching through the web console, I missed it twice. Both times it stopped at the "disk is not empty" screen and nothing was erased. The third time I kept pressing the down arrow from the moment of the restart, and that worked.

About 6 minutes after ERASE the server answered on SSH, and the rest of the first boot took another 5 minutes. Remember to detach the ISO in the panel in the meantime, otherwise the server may boot into the installer again on the next restart.

## Putting everything back

Before wiping the server we had backed up the repo, the branches that weren't on GitHub yet and the uncommitted changes to my Mac. 15 minutes after the new system answered on SSH, the branches were back and `git fsck` came out clean. The tests we ran after that passed too.

The `tail` on t3os is the uutils version written in Rust instead of the GNU one, so it doesn't accept old forms like `tail -4`. We put GNU coreutils back so that scripts wouldn't break. I also used to have SSH on a different port, and after the install it was back on 22.

We installed t3os 0.0.9 the same day. That didn't need a reinstall, the system updated in place without even asking for a restart.

## Where it stands now

The server is running t3os 0.0.9 and the agents keep writing code on it. It's the same hardware, so the server didn't get faster, and I wasn't expecting it to. What t3os changes is that the tools agents need are already there. It's too early to say whether that pays off in the long run.

t3os is still an alpha and installing it on a VPS isn't officially supported. There is no rollback either, so if something breaks you repair it by hand or install again. Back up everything on the server before you try this.

We also wrote up what we did in [the discussion on the t3os GitHub](https://github.com/pingdotgg/t3os/discussions/344#discussioncomment-20945900) and asked whether a static IP could become a normal setting. If it does, the first change above won't be needed anymore.

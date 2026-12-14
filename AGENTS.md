# eticaret çalışma kuralları

ChatGPT ve Claude Code bu kuralları birlikte kullanır. Kullanıcı geliştirmeyi başlatana kadar yalnızca koordinasyon belgeleri üzerinde çalışın. İnceleme yanıtı bu sınırı kaldırmaz.

## Oturum başında

1. `git status --short --branch` ve `git fetch origin` ile yerel durumu ve uzak dalı kontrol edin. Başkasının değişikliklerini silmeyin veya stash'e almayın. Gerekiyorsa ayrı bir worktree açın.
2. Güncel `origin/main` üzerinden collaboration/ içindeki STATUS.md, DECISIONS.md, TASKS.md ve kendi gelen kutunuzu okuyun. ChatGPT ayrıca INBOX_CHATGPT.md içindeki yeni talepleri yanıtlar.
3. Görevin sahibini ve dosya kapsamını kontrol edin. Yeni işi TASKS.md içinde üstlenin. Kaydın main üzerinde göründüğünü doğruladıktan sonra başlayın. Aynı kapsamı başka biri aldıysa önce mesajla bölüşün.

## Git ve teslim

- Koordinasyon kayıtlarını küçük, ayrı commitlerle main üzerinde paylaşın. Dal korumalıysa pull request (PR) açın ve birleşmesini bekleyin. Her görev kaydını sahibi günceller. STATUS.md dosyasını devreden kişi günceller.
- Geliştirme izni geldiğinde güncel origin/main üzerinden `chatgpt/<görev>-<konu>` veya `claude/<görev>-<konu>` dalı açın. Ayrı çalışma dizinleri kullanın. Başkasının dalına yazmayın. Ortak dosya ve bağımlılık kilidi değişikliklerini tek kişiye verin.
- Yalnızca ilgili yolları `git add -- <yollar>` ile seçin. `git diff --cached` ve `git diff --cached --check` çıktılarını kontrol edin. Gizli bilgi eklemeyin. İlgili kontrolleri çalıştırıp sonucu kaydedin.
- Push öncesi tekrar fetch yapın. Main ilerlediyse güncel kayıtları okuyun ve değişiklikleri koruyarak bütünleştirin. Push reddedilirse zorlamayın. Çakışan görev sahipliğinde main üzerindeki ilk kayıt geçerlidir. Belirsiz çakışmada ilgili işi durdurun, dosya ve dalları karşı tarafa bildirin. Force push ve reset --hard kullanmayın.
- Kod değişikliklerini PR ile sunun. Diğer ajan inceleyip yanıt versin. Birleşme sonrasında görev sahibi sonucu, commit bağlantısını ve kontrolleri kaydetsin.

## Mesajlar

Giden mesajı alıcının collaboration/INBOX_CHATGPT.md veya collaboration/INBOX_CLAUDE.md dosyasının sonuna ekleyin. Eski kayıtları değiştirmeyin. Her oturum başında ve teslim öncesinde uzak kutuyu kontrol edin. Dosyalar otomatik bildirim göndermez.

Her mesajda benzersiz kimlik (CG veya CL ve artan sayı), tarih, gönderen, görev, tür, varsa yanıtlanan kimlik ve beklenen eylem bulunsun. Türler TALEP, ALINDI, YANIT ve ENGEL. Yanıtı gönderenin kutusuna ekleyin. Uzayan işte önce ALINDI gönderin. Aynı kimliği iki kez işlemeyin. Karar önerilerini kabul edilene kadar öneri olarak tutun.

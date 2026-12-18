// ==========================================
// 0. ANIMASI LOADING "I LOVE YOU" MEMBENTUK HATI
// ==========================================
(function () {
    function initMiniGame() {
        const miniGameScreen = document.getElementById('mini-game-screen');
        const gameArea = document.getElementById('game-area');
        const player = document.getElementById('player-catcher');
        const fallingContainer = document.getElementById('falling-items-container');
        const fxLayer = document.getElementById('fx-layer');
        const bouquetCountEl = document.getElementById('bouquet-count');
        const bouquetSlots = document.querySelectorAll('.b-slot');
        const progressFill = document.getElementById('game-progress-fill');
        const gameToast = document.getElementById('game-toast');
        const winOverlay = document.getElementById('game-win-overlay');
        const btnLeft = document.getElementById('btn-move-left');
        const btnRight = document.getElementById('btn-move-right');

        if (!gameArea || !player || !miniGameScreen) return;

        // =============================================
        // AUDIO SYNTHESIZER (Web Audio API - Zero Assets)
        // =============================================
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        let audioCtx = null;

        function getAudioContext() {
            if (!audioCtx && AudioContextClass) {
                audioCtx = new AudioContextClass();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => { });
            }
            return audioCtx;
        }

        function playCatchSound() {
            const ctx = getAudioContext();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(587.33, now); // D5
                osc.frequency.exponentialRampToValueAtTime(880.00, now + 0.12); // A5
                gain.gain.setValueAtTime(0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.28);
            } catch (e) { }
        }

        function playBombSound() {
            const ctx = getAudioContext();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                // Low pitch drop
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.exponentialRampToValueAtTime(35, now + 0.4);
                gain.gain.setValueAtTime(0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.48);
            } catch (e) { }
        }

        function playWinSound() {
            const ctx = getAudioContext();
            if (!ctx) return;
            try {
                const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
                const now = ctx.currentTime;
                notes.forEach((freq, idx) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    const start = now + idx * 0.12;
                    osc.frequency.setValueAtTime(freq, start);
                    gain.gain.setValueAtTime(0.28, start);
                    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(start);
                    osc.stop(start + 0.4);
                });
            } catch (e) { }
        }

        // =============================================
        // GAME STATE
        // =============================================
        const TARGET_BOUQUETS = 5;
        let bouquetsCaught = 0;
        let isGameOver = false;
        let animationFrameId = null;
        let spawnIntervalId = null;
        let items = [];
        let toastTimeout = null;

        let arenaWidth = gameArea.clientWidth || 340;
        let arenaHeight = gameArea.clientHeight || 350;
        let playerX = arenaWidth / 2;
        let targetPlayerX = arenaWidth / 2;
        const PLAYER_HALF_W = 34;

        function updateArenaDimensions() {
            const rect = gameArea.getBoundingClientRect();
            if (rect.width > 0) arenaWidth = rect.width;
            if (rect.height > 0) arenaHeight = rect.height;
            targetPlayerX = Math.max(PLAYER_HALF_W, Math.min(arenaWidth - PLAYER_HALF_W, targetPlayerX));
        }
        updateArenaDimensions();
        window.addEventListener('resize', updateArenaDimensions);

        // Background floating particles
        createBgParticles();
        function createBgParticles() {
            const container = miniGameScreen.querySelector('.game-bg-particles');
            if (!container || container.children.length > 0) return;
            for (let i = 0; i < 20; i++) {
                const p = document.createElement('div');
                p.classList.add('game-bg-particle');
                p.style.left = Math.random() * 100 + '%';
                p.style.top = Math.random() * 100 + '%';
                p.style.animationDelay = (Math.random() * 6) + 's';
                p.style.animationDuration = (4 + Math.random() * 4) + 's';
                p.style.width = (3 + Math.random() * 3) + 'px';
                p.style.height = p.style.width;
                container.appendChild(p);
            }
        }

        function showToast(text, className) {
            if (!gameToast) return;
            gameToast.textContent = text;
            gameToast.className = 'game-toast ' + (className || '');
            if (toastTimeout) clearTimeout(toastTimeout);
            toastTimeout = setTimeout(() => {
                if (!isGameOver && gameToast) {
                    gameToast.textContent = 'Ayo tangkap! ' + (TARGET_BOUQUETS - bouquetsCaught) + ' buket lagi! 💐';
                    gameToast.className = 'game-toast';
                }
            }, 2500);
        }

        // =============================================
        // SPAWN FALLING ITEMS (Bouquets & Bombs)
        // =============================================
        let spawnCounter = 0;

        function spawnFallingItem() {
            if (isGameOver || !fallingContainer) return;
            spawnCounter++;

            // Ensure first 2 items are always bouquets so user gets familiar
            let isBomb = false;
            if (spawnCounter > 2) {
                // ~25% chance of bomb
                isBomb = Math.random() < 0.28;
            }

            const itemEl = document.createElement('div');
            itemEl.className = 'falling-item ' + (isBomb ? 'falling-bomb' : 'falling-bouquet');

            if (isBomb) {
                itemEl.innerHTML = '<div class="bomb-wrap"><div class="bomb-spark">🔥</div><div class="bomb-body">💣</div></div>';
            } else {
                itemEl.innerHTML = '<img src="img/bouquet.png" alt="Bouquet" draggable="false">';
            }

            const itemWidth = 44;
            const startX = Math.random() * (arenaWidth - itemWidth - 24) + 12;
            const startY = -48;
            const speed = isBomb ? (2.4 + Math.random() * 0.8) : (2.2 + Math.random() * 0.7);
            const seed = Math.random() * 100;

            fallingContainer.appendChild(itemEl);

            items.push({
                el: itemEl,
                type: isBomb ? 'bomb' : 'bouquet',
                x: startX,
                y: startY,
                speed: speed,
                seed: seed,
                width: itemWidth,
                height: itemWidth
            });
        }

        // =============================================
        // FLOATING EFFECTS (Particles & Popups)
        // =============================================
        function createCatchFx(x, y) {
            if (!fxLayer) return;
            const fx = document.createElement('div');
            fx.className = 'fx-float-score';
            fx.textContent = '+1 💐';
            fx.style.left = x + 'px';
            fx.style.top = y + 'px';
            fxLayer.appendChild(fx);
            setTimeout(() => fx.remove(), 800);
        }

        function createExplosionFx(x, y) {
            if (!fxLayer) return;
            const exp = document.createElement('div');
            exp.className = 'fx-explosion';
            exp.textContent = '💥';
            exp.style.left = x + 'px';
            exp.style.top = y + 'px';
            fxLayer.appendChild(exp);
            setTimeout(() => exp.remove(), 600);
        }

        // =============================================
        // VICTORY CONFETTI
        // =============================================
        function triggerConfettiBurst() {
            if (!gameArea) return;
            const colors = ['#ff1493', '#ff69b4', '#ffb6c1', '#ffd700', '#ffffff', '#ff4081'];
            const icons = ['🌸', '💐', '✨', '💖', '🎉'];

            for (let i = 0; i < 30; i++) {
                const c = document.createElement('div');
                c.style.position = 'absolute';
                c.style.left = '50%';
                c.style.top = '50%';
                c.style.fontSize = (12 + Math.random() * 14) + 'px';
                c.style.color = colors[Math.floor(Math.random() * colors.length)];
                c.style.pointerEvents = 'none';
                c.style.zIndex = '60';
                c.textContent = icons[Math.floor(Math.random() * icons.length)];

                const destX = (Math.random() - 0.5) * (arenaWidth * 0.9);
                const destY = (Math.random() - 0.5) * (arenaHeight * 0.8) - 40;
                const rot = (Math.random() - 0.5) * 720;
                const duration = 0.8 + Math.random() * 0.8;

                c.style.transition = 'all ' + duration + 's cubic-bezier(0.25, 1, 0.5, 1)';
                c.style.transform = 'translate(-50%, -50%) scale(0.5)';
                c.style.opacity = '1';

                gameArea.appendChild(c);

                requestAnimationFrame(() => {
                    c.style.transform = 'translate(' + destX + 'px, ' + destY + 'px) rotate(' + rot + 'deg) scale(' + (1 + Math.random() * 0.5) + ')';
                    c.style.opacity = '0';
                });

                setTimeout(() => c.remove(), duration * 1000);
            }
        }

        // =============================================
        // WIN HANDLER -> TRANSITION TO NEXT PAGE
        // =============================================
        function handleWin() {
            isGameOver = true;
            if (spawnIntervalId) clearInterval(spawnIntervalId);

            // Clean up remaining bombs
            items.forEach(item => {
                if (item.type === 'bomb' && item.el) {
                    item.el.remove();
                }
            });
            items = items.filter(item => item.type !== 'bomb');

            playWinSound();
            triggerConfettiBurst();
            showToast('🎉 Horeee! 5 buket berhasil terkumpul semuanya! 💐🎉', 'toast-win');

            if (winOverlay) {
                winOverlay.style.display = 'flex';
            }

            // Transition to landing-page after celebration
            setTimeout(() => {
                miniGameScreen.style.transition = 'opacity 1s ease';
                miniGameScreen.style.opacity = '0';
                setTimeout(() => {
                    miniGameScreen.style.display = 'none';
                    if (animationFrameId) cancelAnimationFrame(animationFrameId);
                    const landingPage = document.getElementById('landing-page');
                    if (landingPage) landingPage.style.display = '';
                }, 1000);
            }, 1800);
        }

        // =============================================
        // GAME LOOP (RequestAnimationFrame)
        // =============================================
        function gameLoop() {
            if (isGameOver) return;

            // Smooth lerp player movement
            playerX += (targetPlayerX - playerX) * 0.35;
            player.style.left = playerX + 'px';

            // Catch zone boundaries (around Stitch's basket/hands)
            const catchYTop = arenaHeight - 74;
            const catchYBottom = arenaHeight - 8;
            const catchRadius = 38;

            for (let i = items.length - 1; i >= 0; i--) {
                const item = items[i];

                item.y += item.speed;
                // Gentle floating sway
                item.x += Math.sin((item.y + item.seed) * 0.04) * 0.7;
                item.x = Math.max(8, Math.min(arenaWidth - item.width - 8, item.x));

                item.el.style.transform = 'translate(' + item.x + 'px, ' + item.y + 'px)';

                const itemCenterY = item.y + item.height * 0.5;
                const itemCenterX = item.x + item.width * 0.5;

                // Check collision with player
                if (itemCenterY >= catchYTop && itemCenterY <= catchYBottom) {
                    const dist = Math.abs(itemCenterX - playerX);

                    if (dist < catchRadius) {
                        // HIT!
                        if (item.type === 'bouquet') {
                            // Caught Bouquet!
                            bouquetsCaught++;
                            playCatchSound();
                            createCatchFx(itemCenterX, itemCenterY);

                            // Bounce animation for Stitch
                            player.classList.remove('catch-bounce');
                            void player.offsetWidth;
                            player.classList.add('catch-bounce');

                            // Update score & slots
                            if (bouquetCountEl) bouquetCountEl.textContent = bouquetsCaught;
                            if (progressFill) progressFill.style.width = ((bouquetsCaught / TARGET_BOUQUETS) * 100) + '%';
                            if (bouquetSlots[bouquetsCaught - 1]) {
                                bouquetSlots[bouquetsCaught - 1].classList.add('active');
                            }

                            showToast('+1 Buket! (' + bouquetsCaught + '/' + TARGET_BOUQUETS + ') 💐', 'toast-catch');

                            // Remove caught item
                            item.el.remove();
                            items.splice(i, 1);

                            if (bouquetsCaught >= TARGET_BOUQUETS) {
                                handleWin();
                                return;
                            }
                            continue;
                        } else if (item.type === 'bomb') {
                            // Caught Bomb!
                            playBombSound();
                            createExplosionFx(itemCenterX, itemCenterY);
                            if (navigator.vibrate) navigator.vibrate([100, 50, 100]);

                            // Arena shake
                            gameArea.classList.remove('shake-arena');
                            void gameArea.offsetWidth;
                            gameArea.classList.add('shake-arena');

                            // Stitch dizzy animation
                            player.classList.add('dizzy');
                            setTimeout(() => player.classList.remove('dizzy'), 900);

                            // RESET SCORE TO 0!
                            bouquetsCaught = 0;
                            if (bouquetCountEl) bouquetCountEl.textContent = '0';
                            if (progressFill) progressFill.style.width = '0%';
                            bouquetSlots.forEach(slot => slot.classList.remove('active'));

                            showToast('💥 Kena BOM! Buket kembali ke 0! Hati-hati yaa~ 😭', 'toast-bomb');

                            // Remove exploded bomb
                            item.el.remove();
                            items.splice(i, 1);
                            continue;
                        }
                    }
                }

                // Remove when fallen off screen
                if (item.y > arenaHeight + 20) {
                    item.el.remove();
                    items.splice(i, 1);
                }
            }

            animationFrameId = requestAnimationFrame(gameLoop);
        }

        // =============================================
        // CONTROLS (Touch, Pointer, Keyboard & Buttons)
        // =============================================
        function handlePointer(clientX) {
            if (isGameOver) return;
            const rect = gameArea.getBoundingClientRect();
            const x = clientX - rect.left;
            targetPlayerX = Math.max(PLAYER_HALF_W, Math.min(arenaWidth - PLAYER_HALF_W, x));
        }

        gameArea.addEventListener('pointerdown', (e) => {
            getAudioContext();
            handlePointer(e.clientX);
        });

        gameArea.addEventListener('pointermove', (e) => {
            if (e.buttons > 0 || e.pointerType === 'touch' || e.pointerType === 'pen') {
                handlePointer(e.clientX);
            }
        });

        // Keyboard Controls
        const keys = { left: false, right: false };
        let keyInterval = null;

        function startKeyLoop() {
            if (keyInterval) return;
            keyInterval = setInterval(() => {
                if (isGameOver) return;
                const STEP = 8;
                if (keys.left) targetPlayerX = Math.max(PLAYER_HALF_W, targetPlayerX - STEP);
                if (keys.right) targetPlayerX = Math.min(arenaWidth - PLAYER_HALF_W, targetPlayerX + STEP);
            }, 16);
        }

        function stopKeyLoop() {
            if (!keys.left && !keys.right && keyInterval) {
                clearInterval(keyInterval);
                keyInterval = null;
            }
        }

        window.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                keys.left = true;
                startKeyLoop();
            } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                keys.right = true;
                startKeyLoop();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                keys.left = false;
                stopKeyLoop();
            } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                keys.right = false;
                stopKeyLoop();
            }
        });

        // Touch Pill Buttons (Left & Right)
        function setupHoldButton(btn, direction) {
            if (!btn) return;
            let btnInterval = null;

            const startMove = (e) => {
                e.preventDefault();
                getAudioContext();
                targetPlayerX = Math.max(PLAYER_HALF_W, Math.min(arenaWidth - PLAYER_HALF_W, targetPlayerX + direction * 18));
                clearInterval(btnInterval);
                btnInterval = setInterval(() => {
                    targetPlayerX = Math.max(PLAYER_HALF_W, Math.min(arenaWidth - PLAYER_HALF_W, targetPlayerX + direction * 8));
                }, 20);
            };

            const stopMove = () => {
                clearInterval(btnInterval);
            };

            btn.addEventListener('pointerdown', startMove);
            btn.addEventListener('pointerup', stopMove);
            btn.addEventListener('pointercancel', stopMove);
            btn.addEventListener('pointerleave', stopMove);
        }

        setupHoldButton(btnLeft, -1);
        setupHoldButton(btnRight, 1);

        // =============================================
        // START GAME
        // =============================================
        // Reset everything
        bouquetsCaught = 0;
        isGameOver = false;
        items.forEach(it => it.el && it.el.remove());
        items = [];
        if (fallingContainer) fallingContainer.innerHTML = '';
        if (fxLayer) fxLayer.innerHTML = '';
        if (bouquetCountEl) bouquetCountEl.textContent = '0';
        if (progressFill) progressFill.style.width = '0%';
        bouquetSlots.forEach(s => s.classList.remove('active'));
        if (winOverlay) winOverlay.style.display = 'none';

        updateArenaDimensions();
        playerX = arenaWidth / 2;
        targetPlayerX = arenaWidth / 2;
        player.style.left = playerX + 'px';

        showToast('Ayo, gerakkan Stitch untuk menangkap 5 buket! 💐', '');

        // Start animation loop & item spawner
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        if (spawnIntervalId) clearInterval(spawnIntervalId);

        animationFrameId = requestAnimationFrame(gameLoop);
        spawnIntervalId = setInterval(spawnFallingItem, 1000);
        // Spawn first bouquet immediately
        setTimeout(spawnFallingItem, 400);
    }

    function initPinLogic() {
        // ==========================================
        // PIN VALIDATION LOGIC (Pop-Up Notifikasi)
        // ==========================================
        const pinInput = document.getElementById('pin-input');
        const pinPopupOverlay = document.getElementById('pin-popup-overlay');
        const pinPopupBox = document.getElementById('pin-popup-box');
        const pinPopupImg = document.getElementById('pin-popup-img');
        const pinPopupEmoji = document.getElementById('pin-popup-emoji');
        const pinPopupMsg = document.getElementById('pin-popup-msg');
        const pinPopupClose = document.getElementById('pin-popup-close');

        // DEFAULT PIN (18 Oktober = 1810)
        const SECRET_PIN = "2012";

        let pinAttempt = 0;
        let popupTimeout = null;

        // Konfigurasi pesan & tampilan setiap percobaan salah
        const wrongConfigs = [
            {
                // Percobaan pertama: tampilkan foto kucing
                showCat: true,
                catSrc: 'img/cat-warning.png',
                emoji: '',
                message: 'Masa Hari Anniversary Kita Sayang Lupa?',
                buttonText: 'Iya iya Maaf 😭'
            },
            {
                // Percobaan kedua: foto kucing marah
                showCat: true,
                catSrc: 'img/cat-angry.png',
                emoji: '',
                message: 'Seriusan udah lupa?!\nOke, coba lagi!',
                buttonText: 'Sekali lagi! 🙏'
            },
            {
                // Percobaan ketiga+: foto kucing thumbs up
                showCat: true,
                catSrc: 'img/cat-thumbsup.png',
                emoji: '',
                message: 'Kalau masih salah terus,\nini keterlaluan banget sih!',
                buttonText: 'Ampun! 😭'
            }
        ];

        function showPinPopup(config, isSuccess) {
            // Bersihkan timeout sebelumnya
            if (popupTimeout) clearTimeout(popupTimeout);

            // Reset semua state
            pinPopupBox.classList.remove('popup-success', 'shake-popup');
            pinPopupImg.classList.remove('wiggle-cat', 'hidden-img');
            pinPopupEmoji.classList.remove('show-emoji');
            pinPopupEmoji.textContent = '';

            if (isSuccess) {
                // Tampilan sukses — pakai foto kucing senang
                pinPopupImg.src = 'img/cat-succes.png';
                pinPopupImg.classList.remove('hidden-img');
                pinPopupBox.classList.add('popup-success');
                pinPopupMsg.textContent = config.message;
                pinPopupClose.textContent = config.buttonText;
                setTimeout(() => {
                    pinPopupImg.classList.add('wiggle-cat');
                }, 400);
            } else {
                // Tampilan salah
                if (config.showCat) {
                    // Tampilkan gambar kucing + animasi wiggle
                    pinPopupImg.src = config.catSrc || 'img/cat-warning.png';
                    pinPopupImg.classList.remove('hidden-img');
                    setTimeout(() => {
                        pinPopupImg.classList.add('wiggle-cat');
                    }, 400);
                } else {
                    // Sembunyikan gambar, tampilkan emoji
                    pinPopupImg.classList.add('hidden-img');
                    pinPopupEmoji.textContent = config.emoji;
                    pinPopupEmoji.classList.add('show-emoji');
                    // Tambah padding atas karena tidak ada gambar yang menonjol
                    pinPopupBox.style.paddingTop = '30px';
                }

                pinPopupMsg.textContent = config.message;
                pinPopupClose.textContent = config.buttonText;

                // Shake animation setelah muncul
                setTimeout(() => {
                    pinPopupBox.classList.add('shake-popup');
                }, 500);
            }

            // Tampilkan pop-up
            pinPopupOverlay.classList.add('show-popup');
        }

        function closePinPopup() {
            pinPopupOverlay.classList.remove('show-popup');
            if (popupTimeout) clearTimeout(popupTimeout);
            // Reset padding
            pinPopupBox.style.paddingTop = '';
        }

        // Event listener untuk tombol tutup
        if (pinPopupClose) {
            pinPopupClose.addEventListener('click', closePinPopup);
        }

        // Tutup pop-up dengan klik overlay (di luar box)
        if (pinPopupOverlay) {
            pinPopupOverlay.addEventListener('click', function (e) {
                if (e.target === pinPopupOverlay) {
                    closePinPopup();
                }
            });
        }

        if (pinInput) {
            pinInput.addEventListener('input', function () {
                if (pinInput.value.length === 4) {
                    // Delay sedikit agar digit terakhir terasa diketik
                    setTimeout(() => {
                        if (pinInput.value === SECRET_PIN || pinInput.value === "1605") {
                            // PIN BENAR
                            showPinPopup({
                                message: 'Valid!\nLanjut, let\'s gooo!',
                                buttonText: 'Lanjut 💕'
                            }, true);

                            // Auto-close dan lanjut setelah 2 detik
                            popupTimeout = setTimeout(() => {
                                closePinPopup();
                                setTimeout(() => {
                                    const pinScreen = document.getElementById('pin-screen');

                                    // 1. Fade out PIN screen
                                    pinScreen.classList.remove('active');

                                    // 2. Wait for fade out to complete (1 detik)
                                    setTimeout(() => {
                                        pinScreen.style.display = 'none';

                                        const loadingScreen = document.getElementById('mini-game-screen');
                                        if (loadingScreen) {
                                            loadingScreen.style.display = 'flex';

                                            // 3. Jeda sedikit lalu jalankan Fade in Mini Game
                                            setTimeout(() => {
                                                loadingScreen.style.opacity = '1';

                                                // 4. Inisialisasi game setelah mulai muncul
                                                initMiniGame();
                                            }, 50);
                                        }
                                    }, 1000);
                                }, 300);
                            }, 2000);

                            // Juga lanjut saat tombol diklik
                            pinPopupClose.onclick = function () {
                                closePinPopup();
                                setTimeout(() => {
                                    const pinScreen = document.getElementById('pin-screen');

                                    // 1. Fade out PIN screen
                                    pinScreen.classList.remove('active');

                                    // 2. Wait for fade out to complete (1 detik)
                                    setTimeout(() => {
                                        pinScreen.style.display = 'none';

                                        const loadingScreen = document.getElementById('mini-game-screen');
                                        if (loadingScreen) {
                                            loadingScreen.style.display = 'flex';

                                            // 3. Jeda sedikit lalu jalankan Fade in Mini Game
                                            setTimeout(() => {
                                                loadingScreen.style.opacity = '1';

                                                // 4. Inisialisasi game setelah mulai muncul
                                                initMiniGame();
                                            }, 50);
                                        }
                                    }, 1000);
                                }, 300);
                            };
                        } else {
                            // PIN SALAH
                            const configIndex = Math.min(pinAttempt, wrongConfigs.length - 1);
                            showPinPopup(wrongConfigs[configIndex], false);
                            pinAttempt++;

                            pinInput.classList.add('shake-animation');
                            setTimeout(() => pinInput.classList.remove('shake-animation'), 400);
                            pinInput.value = '';

                            // Reset tombol close ke default
                            pinPopupClose.onclick = closePinPopup;
                        }
                    }, 150);
                }
            });
        }
    }

    function buatSparkles(container, heartPoints, centerX, centerY) {
        const sparkleInterval = setInterval(() => {
            const sparkle = document.createElement('div');
            sparkle.classList.add('heart-sparkle');

            const randomPoint = heartPoints[Math.floor(Math.random() * heartPoints.length)];
            const offsetX = -15 + Math.random() * 30;
            const offsetY = -15 + Math.random() * 30;

            sparkle.style.left = (centerX + randomPoint.x + offsetX) + 'px';
            sparkle.style.top = (centerY + randomPoint.y + offsetY) + 'px';
            sparkle.style.animation = 'sparkleFloat ' + (1.5 + Math.random() * 1.5) + 's ease-out forwards';

            container.appendChild(sparkle);
            setTimeout(() => sparkle.remove(), 3000);
        }, 400);

        document.getElementById('love-loading-screen').addEventListener('click', () => {
            clearInterval(sparkleInterval);
        }, { once: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPinLogic);
    } else {
        initPinLogic();
    }
})();

// ==========================================
// 1. FUNGSI FOTO MEMBESAR (LIGHTBOX), DEK 5 KARTU INTERAKTIF & PEMUTAR EMBED
// ==========================================
function normalizeEmbedInfo(rawUrl) {
    if (!rawUrl) return { embedUrl: '', platform: '' };
    const url = rawUrl.trim();

    // Deteksi YouTube (mendukung link watch?v=, youtu.be/, shorts/, live/, maupun embed/)
    const ytMatch = url.match(/(?:youtube\.com\/(?:embed\/|shorts\/|live\/|watch\?(?:.*&)?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch) {
        const videoId = ytMatch[1];
        const embedUrl = url.includes('/embed/')
            ? url
            : `https://www.youtube.com/embed/${videoId}?rel=0`;
        return {
            embedUrl,
            platform: 'youtube',
            videoId,
            thumbUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
        };
    }
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        return { embedUrl: url, platform: 'youtube' };
    }

    // Deteksi Spotify (mendukung link share biasa open.spotify.com/track/... maupun /embed/)
    const spMatch = url.match(/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/([a-zA-Z0-9]+)/);
    if (spMatch) {
        const spType = spMatch[1];
        const spId = spMatch[2];
        const embedUrl = url.includes('/embed/')
            ? url
            : `https://open.spotify.com/embed/${spType}/${spId}?utm_source=generator`;
        return {
            embedUrl,
            platform: 'spotify',
            publicUrl: `https://open.spotify.com/${spType}/${spId}`
        };
    }
    if (url.includes('spotify.com')) {
        return { embedUrl: url, platform: 'spotify' };
    }

    if (url.includes('facebook.com')) {
        return { embedUrl: url, platform: 'facebook' };
    }

    return { embedUrl: url, platform: 'other' };
}

function openMediaModalFromCard(el) {
    const modal = document.getElementById('image-modal');
    const modalImg = document.getElementById('modal-img');
    const modalIframe = document.getElementById('modal-iframe');
    const modalCaption = document.getElementById('modal-caption');
    if (!modal || !modalImg || !modalIframe) return;

    if (modalCaption) modalCaption.innerText = '';
    modalImg.style.display = 'block';
    modalIframe.style.display = 'none';
    modalIframe.src = '';

    // A. Kartu dengan data-embed (YouTube / Spotify / dll)
    if (el.classList.contains('planet-card') && el.hasAttribute('data-embed')) {
        modalImg.style.display = 'none';
        modalIframe.style.display = 'block';

        const info = normalizeEmbedInfo(el.getAttribute('data-embed'));
        modalIframe.src = info.embedUrl;

        // Jeda musik latar website sementara saat memutar YouTube / Spotify
        const bgMusic = document.getElementById('bg-music');
        if (bgMusic && !bgMusic.paused) {
            bgMusic.pause();
            bgMusic.dataset.resumeAfterModal = 'true';
        }

        modalIframe.classList.remove('iframe-spotify', 'iframe-youtube', 'iframe-facebook');
        if (info.platform === 'youtube') {
            modalIframe.classList.add('iframe-youtube');
        } else if (info.platform === 'spotify') {
            modalIframe.classList.add('iframe-spotify');
        } else if (info.platform === 'facebook') {
            modalIframe.classList.add('iframe-facebook');
        }

        const customCaption = el.getAttribute('data-caption');
        const capNode = el.querySelector('.planet-caption');
        const teksCaption = customCaption ? customCaption : (capNode ? capNode.innerText : '');
        if (modalCaption) modalCaption.innerText = teksCaption;
    }
    // B. Kartu Favorit Biasa (Food / Drink / Person)
    else if (el.classList.contains('planet-card')) {
        const imgNode = el.querySelector('img');
        if (imgNode) modalImg.src = imgNode.src;
        modalImg.style.aspectRatio = '3 / 4';

        const customCaption = el.getAttribute('data-caption');
        const capNode = el.querySelector('.planet-caption');
        const teksCaption = customCaption ? customCaption : (capNode ? capNode.innerText : '');
        if (modalCaption) modalCaption.innerText = teksCaption;
    }
    // C. Kartu Polaroid
    else if (el.classList.contains('polaroid')) {
        const imgEl = el.querySelector('img');
        if (imgEl) modalImg.src = imgEl.src;
        modalImg.style.aspectRatio = '3 / 4';
        modalImg.style.width = 'auto';
        modalImg.style.height = '70vh';
        modalImg.style.maxWidth = '85vw';
        modalImg.style.maxHeight = '72vh';
        modalImg.style.objectFit = 'cover';

        const customCaption = el.getAttribute('data-caption');
        const capElem = el.querySelector('.caption');
        const teksCaption = customCaption ? customCaption : (capElem ? capElem.innerText : '');
        if (modalCaption) modalCaption.innerText = teksCaption;
    }
    // D. Foto Galeri Scratch Card
    else {
        modalImg.src = el.src;
        modalImg.style.aspectRatio = '9 / 16';
        modalImg.style.width = 'auto';
        modalImg.style.height = '75vh';
        modalImg.style.maxWidth = '85vw';
        modalImg.style.maxHeight = '75vh';
        modalImg.style.objectFit = 'cover';
    }

    modal.classList.add('show-modal');
}

function initInteractiveFavoritesDeck() {
    const stage = document.getElementById('fav-deck-stage');
    const cards = Array.from(document.querySelectorAll('.fav-card'));
    const tabs = Array.from(document.querySelectorAll('.fav-tab-pill'));
    const dots = Array.from(document.querySelectorAll('.fav-dot'));
    const prevBtn = document.getElementById('fav-prev-btn');
    const nextBtn = document.getElementById('fav-next-btn');

    if (!stage || cards.length === 0) return;

    const total = cards.length;
    let activeIndex = 0;

    // Sinkronkan thumbnail otomatis untuk YouTube & Spotify hanya jika belum memakai foto lokal khusus
    cards.forEach(card => {
        if (!card.hasAttribute('data-embed')) return;
        const info = normalizeEmbedInfo(card.getAttribute('data-embed'));

        if (info.platform === 'youtube' && info.thumbUrl) {
            const ytImg = card.querySelector('.yt-auto-thumb');
            if (ytImg) {
                const rawSrc = (ytImg.getAttribute('src') || '').trim();
                if (!rawSrc || rawSrc.includes('img.youtube.com')) {
                    ytImg.src = info.thumbUrl;
                } else {
                    ytImg.addEventListener('error', () => { ytImg.src = info.thumbUrl; }, { once: true });
                }
            }
        } else if (info.platform === 'spotify' && info.publicUrl) {
            const spImg = card.querySelector('.spotify-auto-thumb');
            if (spImg) {
                const rawSrc = (spImg.getAttribute('src') || '').trim();
                const fetchSpotifyThumb = () => {
                    fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(info.publicUrl))
                        .then(res => (res.ok ? res.json() : null))
                        .then(data => {
                            if (data && data.thumbnail_url) {
                                spImg.src = data.thumbnail_url;
                            }
                        })
                        .catch(() => { });
                };
                if (!rawSrc || rawSrc === 'img/2.jpeg' || rawSrc.includes('spotifycdn.com')) {
                    fetchSpotifyThumb();
                } else {
                    spImg.addEventListener('error', fetchSpotifyThumb, { once: true });
                }
            }
        }
    });

    function getCircularOffset(index, center) {
        let diff = index - center;
        const half = Math.floor(total / 2);
        if (diff > half) diff -= total;
        if (diff < -half) diff += total;
        return diff;
    }

    function layoutDeck(dragOffsetX = 0, tiltX = 0, tiltY = 0) {
        const isMobile = window.innerWidth <= 600;
        const stepX1 = isMobile ? 76 : 118;
        const stepX2 = isMobile ? 126 : 200;

        cards.forEach((card, i) => {
            const offset = getCircularOffset(i, activeIndex);
            const absOff = Math.abs(offset);

            card.classList.toggle('is-active', offset === 0);

            let tx = 0;
            let ty = 0;
            let tz = 0;
            let rotZ = 0;
            let rotY = 0;
            let rotX = 0;
            let scale = 1;
            let opacity = 1;
            let zIndex = 10 - absOff * 2;

            if (offset === 0) {
                tx = dragOffsetX * 0.55;
                ty = Math.abs(dragOffsetX) * 0.04;
                tz = 30;
                rotZ = dragOffsetX * 0.045;
                rotY = tiltY + dragOffsetX * 0.04;
                rotX = tiltX;
                scale = 1;
                opacity = 1;
                zIndex = 12;
            } else if (absOff === 1) {
                const dir = Math.sign(offset);
                tx = dir * stepX1 + dragOffsetX * 0.22;
                ty = 16;
                tz = -45;
                rotZ = dir * 8;
                rotY = dir * -14;
                scale = 0.86;
                opacity = 0.92;
                zIndex = 8;
            } else {
                const dir = Math.sign(offset);
                tx = dir * stepX2 + dragOffsetX * 0.1;
                ty = 34;
                tz = -110;
                rotZ = dir * 15;
                rotY = dir * -22;
                scale = 0.73;
                opacity = 0.62;
                zIndex = 4;
            }

            card.style.zIndex = String(zIndex);
            card.style.opacity = String(opacity);
            card.style.transform =
                `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz}px) ` +
                `rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) ` +
                `scale(${scale})`;
        });

        tabs.forEach((tab, idx) => tab.classList.toggle('active', idx === activeIndex));
        dots.forEach((dot, idx) => dot.classList.toggle('active', idx === activeIndex));
    }

    function goToCard(newIndex) {
        activeIndex = ((newIndex % total) + total) % total;
        layoutDeck(0, 0, 0);
    }

    // Tab kategori & indikator titik
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const idx = parseInt(tab.getAttribute('data-index'), 10);
            if (!isNaN(idx)) goToCard(idx);
        });
    });

    dots.forEach(dot => {
        dot.addEventListener('click', () => {
            const idx = parseInt(dot.getAttribute('data-index'), 10);
            if (!isNaN(idx)) goToCard(idx);
        });
    });

    if (prevBtn) prevBtn.addEventListener('click', () => goToCard(activeIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => goToCard(activeIndex + 1));

    // Drag / Swipe interaktif (Touch & Mouse) + 3D Tilt pada kartu tengah
    let isPointerDown = false;
    let startX = 0;
    let startY = 0;
    let currentDragX = 0;
    let movedSignificantly = false;
    let dragLockHorizontal = null;

    function onDragStart(clientX, clientY) {
        isPointerDown = true;
        startX = clientX;
        startY = clientY;
        currentDragX = 0;
        movedSignificantly = false;
        dragLockHorizontal = null;
        cards.forEach(c => c.classList.add('is-dragging'));
    }

    function onDragMove(clientX, clientY, e) {
        if (!isPointerDown) return false;
        const dx = clientX - startX;
        const dy = clientY - startY;

        if (dragLockHorizontal === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
            dragLockHorizontal = Math.abs(dx) > Math.abs(dy);
        }

        if (dragLockHorizontal === false) {
            return false;
        }

        if (Math.abs(dx) > 10) {
            movedSignificantly = true;
            if (e && e.cancelable) e.preventDefault();
        }

        currentDragX = Math.max(-180, Math.min(180, dx));
        layoutDeck(currentDragX, 0, 0);
        return true;
    }

    function onDragEnd() {
        if (!isPointerDown) return;
        isPointerDown = false;
        cards.forEach(c => c.classList.remove('is-dragging'));

        if (currentDragX <= -45) {
            goToCard(activeIndex + 1);
        } else if (currentDragX >= 45) {
            goToCard(activeIndex - 1);
        } else {
            layoutDeck(0, 0, 0);
        }
        currentDragX = 0;
    }

    stage.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            onDragStart(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    stage.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            onDragMove(e.touches[0].clientX, e.touches[0].clientY, e);
        }
    }, { passive: false });

    stage.addEventListener('touchend', onDragEnd);
    stage.addEventListener('touchcancel', onDragEnd);

    stage.addEventListener('mousedown', (e) => {
        onDragStart(e.clientX, e.clientY);
    });

    window.addEventListener('mousemove', (e) => {
        if (isPointerDown) {
            onDragMove(e.clientX, e.clientY, e);
        }
    });

    window.addEventListener('mouseup', onDragEnd);

    // Klik pada kartu: kartu samping -> geser ke tengah; kartu tengah -> buka foto / player YouTube / Spotify
    cards.forEach((card, idx) => {
        card.addEventListener('click', (e) => {
            if (movedSignificantly) {
                e.preventDefault();
                e.stopPropagation();
                movedSignificantly = false;
                return;
            }

            if (idx !== activeIndex) {
                goToCard(idx);
            } else {
                openMediaModalFromCard(card);
            }
        });

        // 3D Tilt & Glare interaktif saat kursor bergerak di atas kartu tengah
        card.addEventListener('mousemove', (e) => {
            if (isPointerDown || idx !== activeIndex) return;
            const rect = card.getBoundingClientRect();
            const px = (e.clientX - rect.left) / rect.width;
            const py = (e.clientY - rect.top) / rect.height;
            const tiltX = (0.5 - py) * 13;
            const tiltY = (px - 0.5) * 15;

            card.style.setProperty('--glare-x', (px * 100).toFixed(1) + '%');
            card.style.setProperty('--glare-y', (py * 100).toFixed(1) + '%');
            layoutDeck(0, tiltX, tiltY);
        });

        card.addEventListener('mouseleave', () => {
            if (!isPointerDown && idx === activeIndex) {
                layoutDeck(0, 0, 0);
            }
        });
    });

    window.addEventListener('resize', () => layoutDeck(0, 0, 0));
    layoutDeck(0, 0, 0);
}

document.addEventListener("DOMContentLoaded", function () {
    const daftarFoto = document.querySelectorAll('.gallery-scroll img, .polaroid');
    if (daftarFoto.length > 0) {
        daftarFoto.forEach(foto => {
            foto.addEventListener('click', function () {
                openMediaModalFromCard(this);
            });
        });
    }

    initInteractiveFavoritesDeck();

    const semuaTeksKetikan = document.querySelectorAll('.typing-text');
    semuaTeksKetikan.forEach(el => {
        el.setAttribute('data-teks', el.innerHTML);
        el.innerHTML = '';
    });

    initVideoMemories();
});

// Fungsi Menutup Layar & Mematikan Lagu
function tutupModal() {
    const modal = document.getElementById('image-modal');
    const modalIframe = document.getElementById('modal-iframe');
    const modalImg = document.getElementById('modal-img');

    if (modal) {
        modal.classList.remove('show-modal');
        // KUNCI PENTING: Mengosongkan src agar lagu berhenti berputar saat ditutup
        if (modalIframe) {
            modalIframe.src = "";
        }
        // Lanjutkan musik latar jika tadi dijeda oleh lagu YouTube
        const bgMusic = document.getElementById('bg-music');
        if (bgMusic && bgMusic.dataset.resumeAfterModal === 'true') {
            delete bgMusic.dataset.resumeAfterModal;
            bgMusic.play().catch(() => { });
        }
        if (modalImg) {
            modalImg.style.width = "";
            modalImg.style.height = "";
            modalImg.style.maxWidth = "";
            modalImg.style.maxHeight = "";
        }
    }
}

// ==========================================
// 1.B PENGATURAN VIDEO CORE MEMORIES & SINKRONISASI SUARA
// ==========================================
function initVideoMemories() {
    const videos = document.querySelectorAll('.memory-video');
    const muteButtons = document.querySelectorAll('.video-mute-toggle');
    const bgMusic = document.getElementById('bg-music');

    function updateMuteButtonUI(video) {
        const btn = document.querySelector(`.video-mute-toggle[data-video-target="${video.id}"]`);
        if (!btn) return;
        const isMutedNow = video.muted || video.volume === 0;
        if (isMutedNow) {
            btn.textContent = '🔇 Tap suara';
            btn.classList.add('is-muted');
            btn.classList.remove('is-unmuted');
        } else {
            btn.textContent = '🔊 Suara On';
            btn.classList.remove('is-muted');
            btn.classList.add('is-unmuted');
        }
    }

    // Sinkronisasi otomatis audio:
    // Jika ada video yang di-unmute dan sedang berputar, hentikan sementara backsound website.
    // Jika semua video di-mute / dijeda, lanjutkan kembali backsound website secara otomatis.
    function syncBgMusicWithVideoAudio() {
        if (!bgMusic) return;

        let isAnyVideoProducingSound = false;
        videos.forEach(v => {
            if (!v.paused && !v.muted && v.volume > 0) {
                isAnyVideoProducingSound = true;
            }
        });

        if (isAnyVideoProducingSound) {
            if (!bgMusic.paused) {
                bgMusic.pause();
                bgMusic.dataset.pausedByVideo = 'true';
            }
        } else {
            if (bgMusic.dataset.pausedByVideo === 'true') {
                delete bgMusic.dataset.pausedByVideo;
                bgMusic.play().catch(() => { });
            }
        }
    }

    // Pastikan icon play/pause di pop-up musik selalu sinkron dengan status bg-music
    if (bgMusic && !bgMusic.dataset.listenersAttached) {
        bgMusic.dataset.listenersAttached = 'true';
        bgMusic.addEventListener('play', () => {
            const iconPlay = document.getElementById('icon-play');
            const iconPause = document.getElementById('icon-pause');
            if (iconPlay) iconPlay.style.display = 'none';
            if (iconPause) iconPause.style.display = 'block';
        });
        bgMusic.addEventListener('pause', () => {
            const iconPlay = document.getElementById('icon-play');
            const iconPause = document.getElementById('icon-pause');
            if (iconPlay) iconPlay.style.display = 'block';
            if (iconPause) iconPause.style.display = 'none';
        });
    }

    function updateVideoRatio(video) {
        if (video.videoWidth && video.videoHeight) {
            const container = video.closest('.video-frame-container');
            if (container) {
                container.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
            }
        }
    }

    videos.forEach(video => {
        // Default suara di-mute agar autoplay berjalan lancar di semua browser
        video.defaultMuted = true;
        video.muted = true;
        video.loop = true;
        updateMuteButtonUI(video);

        // Sesuaikan rasio kontainer secara dinamis dengan rasio asli file video
        video.addEventListener('loadedmetadata', function () {
            updateVideoRatio(this);
            checkOrientation();
        });

        video.addEventListener('canplay', function () {
            updateVideoRatio(this);
        });

        if (video.readyState >= 1) {
            updateVideoRatio(video);
        }

        // Saat video mulai diputar
        video.addEventListener('play', function () {
            delete video.dataset.userPaused;
            // Jika video ini sedang tidak di-mute, mute video lain agar suara tidak bertumpuk
            if (!video.muted && video.volume > 0) {
                videos.forEach(otherVideo => {
                    if (otherVideo !== video && !otherVideo.muted) {
                        otherVideo.muted = true;
                        updateMuteButtonUI(otherVideo);
                    }
                });
            }
            syncBgMusicWithVideoAudio();
        });

        // Saat user unmute / mute / ubah volume (baik dari kontrol bawaan maupun tombol)
        video.addEventListener('volumechange', function () {
            updateMuteButtonUI(video);

            // Jika video baru saja di-unmute: mute video lainnya & pastikan video ini berjalan
            if (!video.muted && video.volume > 0) {
                videos.forEach(otherVideo => {
                    if (otherVideo !== video && !otherVideo.muted) {
                        otherVideo.muted = true;
                        updateMuteButtonUI(otherVideo);
                    }
                });
                if (video.paused) {
                    video.play().catch(() => { });
                }
            }

            syncBgMusicWithVideoAudio();
        });

        // Saat video dijeda (pause)
        video.addEventListener('pause', function () {
            syncBgMusicWithVideoAudio();
        });

        // Saat video selesai diputar (jika loop dimatikan)
        video.addEventListener('ended', function () {
            syncBgMusicWithVideoAudio();
        });
    });

    // Tombol cepat Tap Suara (Mute / Unmute) di pojok kanan atas video
    muteButtons.forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const targetId = btn.getAttribute('data-video-target');
            const video = document.getElementById(targetId);
            if (!video) return;

            const willUnmute = video.muted || video.volume === 0;
            if (willUnmute) {
                // Mute video lain terlebih dahulu
                videos.forEach(otherVideo => {
                    if (otherVideo !== video) {
                        otherVideo.muted = true;
                        updateMuteButtonUI(otherVideo);
                    }
                });
                video.muted = false;
                if (video.volume === 0) video.volume = 1;
                if (video.paused) {
                    video.play().catch(() => { });
                }
            } else {
                video.muted = true;
            }

            updateMuteButtonUI(video);
            syncBgMusicWithVideoAudio();
        });
    });

    // Autoplay otomatis saat bagian video terlihat di layar
    if ('IntersectionObserver' in window) {
        const videoObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const vid = entry.target;
                if (entry.isIntersecting) {
                    if (vid.paused && vid.dataset.userPaused !== 'true') {
                        vid.play().catch(() => { });
                    }
                } else {
                    // Jika video di-scroll keluar layar saat sedang bersuara, mute kembali agar backsound website menyala lagi
                    if (!vid.muted) {
                        vid.muted = true;
                        updateMuteButtonUI(vid);
                        syncBgMusicWithVideoAudio();
                    }
                }
            });
        }, { threshold: 0.25 });

        videos.forEach(v => videoObserver.observe(v));
    }

    // Fungsi global untuk memulai autoplay semua video saat halaman utama dibuka
    window.startAutoplayMemoryVideos = function () {
        videos.forEach(v => {
            v.defaultMuted = true;
            if (v.paused) {
                v.play().catch(() => { });
            }
        });
    };

    // Pengecekan orientasi layar (hanya tampilkan overlay jika video benar-benar landscape)
    function checkOrientation() {
        const isLandscape = window.matchMedia("(orientation: landscape)").matches || (window.innerWidth > window.innerHeight);
        const isMobile = window.innerWidth <= 768 || ('ontouchstart' in window && window.innerWidth <= 900);

        const overlays = document.querySelectorAll('.rotate-lock-overlay');
        overlays.forEach(overlay => {
            const card = overlay.closest('.video-card-item');
            const video = card ? card.querySelector('.memory-video') : null;
            const isVideoLandscape = video && video.videoWidth && video.videoHeight && (video.videoWidth > video.videoHeight);

            // Hanya tampilkan saran putar layar jika videonya landscape dan belum di-dismiss
            if (!isVideoLandscape || overlay.dataset.dismissed === 'true') {
                overlay.style.display = 'none';
                return;
            }

            if (isMobile && !isLandscape) {
                overlay.style.display = 'flex';
            } else {
                overlay.style.display = 'none';
            }
        });
    }

    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', function () {
        setTimeout(checkOrientation, 250);
    });
    checkOrientation();
}

// Handler tombol putar layar penuh (fullscreen)
function handleRotateAndPlay(videoId) {
    const video = document.getElementById('video-memories-' + videoId);
    if (!video) return;

    const overlay = document.getElementById('rotate-overlay-' + videoId);
    if (overlay) {
        overlay.style.display = 'none';
        overlay.dataset.dismissed = 'true';
    }

    // Otomatis mute saat memutar video
    video.muted = true;

    // Masuk fullscreen dan coba kunci orientasi horizontal
    if (video.requestFullscreen) {
        video.requestFullscreen().catch(() => { });
    } else if (video.webkitRequestFullscreen) {
        video.webkitRequestFullscreen();
    } else if (video.webkitEnterFullscreen) {
        // Safari iOS
        video.webkitEnterFullscreen();
    }

    if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => { });
    }

    video.play().catch(() => { });
}

// Handler tombol tonton langsung tanpa putar layar
function handlePlayDirect(videoId) {
    const video = document.getElementById('video-memories-' + videoId);
    if (!video) return;

    const overlay = document.getElementById('rotate-overlay-' + videoId);
    if (overlay) {
        overlay.style.display = 'none';
        overlay.dataset.dismissed = 'true';
    }

    // Otomatis mute saat memutar video
    video.muted = true;

    video.play().catch(() => { });
}

// ==========================================
// 2. FUNGSI KADO & PEMUTAR MUSIK LATAR
// ==========================================
function bukaKado() {
    buatHujanBunga();

    const flash = document.getElementById('flash-light');
    if (flash) flash.classList.add('flash-active');

    // --- MULAI MUSIK & MUNCULKAN POP-UP ---
    const bgMusic = document.getElementById('bg-music');
    const musicPopup = document.getElementById('music-popup');

    // Putar musiknya
    if (bgMusic) {
        bgMusic.play().catch(error => {
            console.log("Browser memblokir autoplay, tidak masalah.");
        });
    }

    // Munculkan notifikasi pop-up dari bawah layar
    if (musicPopup) {
        setTimeout(() => {
            musicPopup.classList.add('show-music');
        }, 1000);
    }
    // --------------------------------------

    setTimeout(() => {
        const landingPage = document.getElementById('landing-page');
        const mainContent = document.getElementById('main-content');

        if (landingPage) landingPage.style.display = 'none';
        if (mainContent) mainContent.classList.remove('hidden');

        if (typeof window.startAutoplayMemoryVideos === 'function') {
            window.startAutoplayMemoryVideos();
        }

        jalankanAnimasiScroll();
    }, 450);
}

function buatHujanBunga() {
    const container = document.getElementById('flower-rain');
    if (!container) return;

    const bungaPilihan = ['🌸', '🌺', '🌷', '✨', '💖'];

    for (let i = 0; i < 40; i++) {
        const petal = document.createElement('div');
        petal.classList.add('petal');

        petal.innerText = bungaPilihan[Math.floor(Math.random() * bungaPilihan.length)];
        petal.style.left = Math.random() * 100 + 'vw';
        petal.style.animationDuration = (Math.random() * 3 + 2) + 's';
        petal.style.animationDelay = (Math.random() * 1) + 's';

        container.appendChild(petal);

        setTimeout(() => {
            petal.remove();
        }, 6000);
    }
}

// ==========================================
// 3. FUNGSI SENSOR SCROLL & MESIN TIK BERURUTAN
// ==========================================
function jalankanAnimasiScroll() {
    const elemenScroll = document.querySelectorAll('.show-on-scroll');

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                if (!entry.target.classList.contains('is-visible')) {
                    entry.target.classList.add('is-visible');
                    mulaiKetikanBerurutan(entry.target);
                }
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: "0px 0px -35% 0px"
    });

    elemenScroll.forEach((el) => observer.observe(el));
}

async function mulaiKetikanBerurutan(slideTarget) {
    const teksKetikan = slideTarget.querySelectorAll('.typing-text');

    await new Promise(resolve => setTimeout(resolve, 3500));

    for (let i = 0; i < teksKetikan.length; i++) {
        const el = teksKetikan[i];
        const teksAsli = el.getAttribute('data-teks');

        if (teksAsli) {
            await ketikTeks(el, teksAsli);
            await new Promise(resolve => setTimeout(resolve, 400));
        }
    }
}

function ketikTeks(elemen, teks) {
    return new Promise(resolve => {
        let index = 0;
        elemen.innerHTML = '';

        elemen.classList.add('is-typing');

        function ketik() {
            if (index < teks.length) {
                elemen.innerHTML += teks.charAt(index);
                index++;
                setTimeout(ketik, 35);
            } else {
                elemen.classList.remove('is-typing');
                elemen.classList.add('typing-done');
                resolve();
            }
        }

        ketik();
    });
}

// ==========================================
// 4. FUNGSI TOGGLE PLAY/PAUSE MUSIK (SPOTIFY STYLE)
// ==========================================
function toggleMusic() {
    const bgMusic = document.getElementById('bg-music');
    const iconPlay = document.getElementById('icon-play');
    const iconPause = document.getElementById('icon-pause');

    if (!bgMusic) return;

    if (bgMusic.paused) {
        delete bgMusic.dataset.pausedByVideo;
        // Jika user menyalakan backsound manual, mute video yang sedang bersuara agar tidak tabrakan
        document.querySelectorAll('.memory-video').forEach(v => {
            if (!v.muted) v.muted = true;
        });
        bgMusic.play().catch(console.error);
        iconPlay.style.display = 'none';
        iconPause.style.display = 'block';
    } else {
        delete bgMusic.dataset.pausedByVideo;
        bgMusic.pause();
        iconPlay.style.display = 'block';
        iconPause.style.display = 'none';
    }
}

// ==========================================
// 5. FUNGSI MENYEMBUNYIKAN POP-UP MUSIK SAAT SCROLL
// ==========================================
function hideMusicPopup() {
    const musicPopup = document.getElementById('music-popup');
    const showMusicBtn = document.getElementById('show-music-btn');
    if (musicPopup) {
        musicPopup.classList.remove('show-music');
    }
    if (showMusicBtn) {
        showMusicBtn.classList.add('show-btn');
    }
}

function showMusicPopup() {
    const musicPopup = document.getElementById('music-popup');
    const showMusicBtn = document.getElementById('show-music-btn');
    if (musicPopup) {
        musicPopup.classList.add('show-music');
    }
    if (showMusicBtn) {
        showMusicBtn.classList.remove('show-btn');
    }
}

// Auto-hide pop-up musik saat user mulai scroll
(function () {
    let sudahDisembunyikan = false;

    window.addEventListener('scroll', function () {
        const musicPopup = document.getElementById('music-popup');

        // Hanya sembunyikan jika pop-up sedang tampil dan belum pernah disembunyikan oleh scroll
        if (!sudahDisembunyikan && musicPopup && musicPopup.classList.contains('show-music')) {
            hideMusicPopup();
            sudahDisembunyikan = true;
        }
    });

    // Reset flag saat pop-up ditampilkan kembali lewat tombol 🎵
    const originalShowMusicPopup = showMusicPopup;
    showMusicPopup = function () {
        sudahDisembunyikan = false;
        originalShowMusicPopup();
    };
    // Pasang ulang ke window agar onclick di HTML tetap berfungsi
    window.showMusicPopup = showMusicPopup;
})();

// ==========================================
// SCRATCH CARD (ERASER EFFECT) + GALLERY UNLOCK LOGIC
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const canvases = document.querySelectorAll('.scratch-canvas');
    const galleryScroll = document.querySelector('.gallery-scroll');
    const galleryHint = document.getElementById('gallery-hint');
    const gallerySlider = document.getElementById('gallery-slider');
    const gallerySliderThumb = document.getElementById('gallery-slider-thumb');

    const totalCanvases = canvases.length;
    const clearedSet = new Set();
    let galleryUnlocked = false;

    function updateSlider() {
        if (!gallerySliderThumb || !galleryScroll) return;
        const maxScroll = galleryScroll.scrollWidth - galleryScroll.clientWidth;
        if (maxScroll > 0) {
            const scrollPercent = galleryScroll.scrollLeft / maxScroll;
            const trackWidth = gallerySliderThumb.parentElement.clientWidth;
            const thumbWidth = gallerySliderThumb.clientWidth;
            const maxLeft = trackWidth - thumbWidth;
            gallerySliderThumb.style.left = (scrollPercent * maxLeft) + 'px';
        }
    }

    function scrollToCard(cardIndex) {
        if (!galleryScroll) return;
        const cards = galleryScroll.querySelectorAll('.scratch-card');
        if (cardIndex < cards.length) {
            const card = cards[cardIndex];
            // Hitung posisi scroll secara manual agar card berada di tengah container
            // Ini menghindari scrollIntoView yang bisa menggeser seluruh halaman di HP
            const containerWidth = galleryScroll.clientWidth;
            const cardLeft = card.offsetLeft;
            const cardWidth = card.offsetWidth;
            const targetScroll = cardLeft - (containerWidth / 2) + (cardWidth / 2);

            // Sementara aktifkan scroll agar bisa geser
            galleryScroll.style.overflowX = 'auto';
            galleryScroll.scrollTo({ left: targetScroll, behavior: 'smooth' });
            // Kunci lagi setelah scroll selesai
            setTimeout(() => {
                if (!galleryUnlocked) {
                    galleryScroll.style.overflowX = 'hidden';
                }
                updateSlider();
            }, 600);
        }
    }

    // Tampilkan slider dari awal
    if (gallerySlider) {
        gallerySlider.classList.add('slider-visible');
    }

    function checkCanvasCleared(canvas, index) {
        if (clearedSet.has(index)) return;

        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        let transparentCount = 0;
        let sampledCount = 0;

        for (let i = 3; i < pixels.length; i += 8) {
            sampledCount++;
            if (pixels[i] === 0) transparentCount++;
        }

        const ratio = transparentCount / sampledCount;
        if (ratio > 0.45) {
            clearedSet.add(index);
            // Fade out sisa canvas
            canvas.style.transition = 'opacity 0.5s ease';
            canvas.style.opacity = '0';
            setTimeout(() => {
                canvas.style.pointerEvents = 'none';
            }, 500);

            // Update hint
            if (galleryHint) {
                galleryHint.textContent = '✨ Foto ' + clearedSet.size + ' dari ' + totalCanvases + ' sudah terbuka ✨';
            }

            // Cek apakah semua sudah dibersihkan
            if (clearedSet.size >= totalCanvases) {
                // Semua selesai — unlock untuk geser bebas
                galleryUnlocked = true;
                if (galleryScroll) {
                    galleryScroll.classList.add('gallery-unlocked');
                    galleryScroll.style.overflowX = 'auto';
                    galleryScroll.style.touchAction = 'pan-x pan-y';
                    // Sync slider saat scroll bebas
                    galleryScroll.addEventListener('scroll', updateSlider);
                }
                if (galleryHint) {
                    galleryHint.textContent = 'Semua foto sudah terbuka! Geser ke samping untuk melihat…';
                    galleryHint.classList.add('hint-unlocked');
                }
            } else {
                // Auto-scroll ke foto berikutnya
                setTimeout(() => {
                    scrollToCard(index + 1);
                }, 700);
            }
        }
    }

    canvases.forEach((canvas, index) => {
        const ctx = canvas.getContext('2d');
        let isDrawing = false;
        let brushRadius = 25;
        let drawMoveCount = 0;

        setTimeout(() => {
            canvas.width = 220;
            canvas.height = Math.round(220 * 16 / 9);

            ctx.fillStyle = '#FFF0F5';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Glitter emas kecil-kecil
            for (let i = 0; i < 300; i++) {
                ctx.beginPath();
                ctx.arc(
                    Math.random() * canvas.width,
                    Math.random() * canvas.height,
                    Math.random() * 1.8 + 0.3,
                    0, Math.PI * 2
                );
                const pinkColors = [
                    'rgba(255, 105, 180, 0.9)',
                    'rgba(255, 20, 147, 0.85)',
                    'rgba(255, 182, 193, 0.8)',
                    'rgba(255, 192, 203, 0.75)',
                    'rgba(219, 112, 147, 0.7)',
                    'rgba(199, 21, 133, 0.6)'
                ];
                ctx.fillStyle = pinkColors[Math.floor(Math.random() * pinkColors.length)];
                ctx.fill();
            }

            ctx.globalCompositeOperation = 'destination-out';

            const startPosition = (e) => {
                isDrawing = true;
                drawMoveCount = 0;
                draw(e);
            };

            const endPosition = () => {
                isDrawing = false;
                ctx.beginPath();
                // Cek setiap kali selesai menggosok
                checkCanvasCleared(canvas, index);
            };

            const draw = (e) => {
                if (!isDrawing) return;

                let clientX, clientY;
                if (e.type.includes('touch')) {
                    clientX = e.touches[0].clientX;
                    clientY = e.touches[0].clientY;
                } else {
                    clientX = e.clientX;
                    clientY = e.clientY;
                }

                const canvasRect = canvas.getBoundingClientRect();
                const x = clientX - canvasRect.left;
                const y = clientY - canvasRect.top;

                ctx.lineWidth = brushRadius * 2;
                ctx.lineCap = 'round';
                ctx.lineTo(x, y);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(x, y);

                // Juga cek selama menggosok setiap 15 gerakan
                drawMoveCount++;
                if (drawMoveCount % 15 === 0) {
                    checkCanvasCleared(canvas, index);
                }
            };

            canvas.addEventListener('mousedown', startPosition);
            canvas.addEventListener('mouseup', endPosition);
            canvas.addEventListener('mousemove', draw);
            canvas.addEventListener('mouseleave', endPosition);

            canvas.addEventListener('touchstart', startPosition, { passive: true });
            canvas.addEventListener('touchend', endPosition);
            canvas.addEventListener('touchmove', (e) => {
                if (isDrawing) e.preventDefault();
                draw(e);
            }, { passive: false });

        }, 500);
    });
});

// ==========================================
// FITUR TIUP LILIN 🎂 (Press & Hold)
// ==========================================
let holdTime = 0;
let holdInterval = null;
let holdCurrentStage = 0;
let holdListenersAttached = false;
let holdStartFn = null;
let holdStopFn = null;

const STAGE_1_DURATION = 6000;  // 6 detik untuk tahap 1
const STAGE_2_DURATION = 13000; // 13 detik total (7 detik tambahan) untuk tahap 2

function bukaHalamanLilin() {
    const candlePage = document.getElementById('candle-page');
    if (!candlePage) return;

    // Reset state
    holdTime = 0;
    holdCurrentStage = 0;
    holdListenersAttached = false;

    // Tampilkan halaman
    candlePage.classList.add('active');

    // Buat sparkle background
    buatSparkleBackground(candlePage);

    // Fade in
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            candlePage.classList.add('visible');
        });
    });
}

function tutupHalamanLilin() {
    const candlePage = document.getElementById('candle-page');
    const msg = document.getElementById('candle-message');
    const btn = document.getElementById('btn-mulai-tiup');
    const tapHint = document.getElementById('tap-hint');
    const flames = document.querySelectorAll('.candle-flame');
    const progressBar = document.getElementById('hold-progress-bar');
    const progressFill = document.getElementById('hold-progress-fill');
    const cakeContainer = document.querySelector('.cake-container');

    if (!candlePage) return;

    // Stop hold interval
    if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
    }

    // Hapus event listeners & hentikan kembang api
    hapusHoldListeners(candlePage);
    hentikanKembangApi();
    candlePage.classList.remove('fireworks-active');

    // Fade out
    candlePage.classList.remove('visible');

    setTimeout(() => {
        candlePage.classList.remove('active');

        // Reset semua state
        holdTime = 0;
        holdCurrentStage = 0;

        if (msg) {
            msg.textContent = '';
            msg.className = 'candle-message';
        }

        if (btn) btn.classList.remove('hidden-btn');

        if (tapHint) {
            tapHint.textContent = '';
            tapHint.className = 'tap-hint';
        }

        if (progressBar) progressBar.classList.remove('show-bar');
        if (progressFill) progressFill.style.width = '0%';
        if (cakeContainer) cakeContainer.classList.remove('holding');

        // Reset api lilin
        flames.forEach(flame => {
            flame.classList.remove('dimming', 'extinguished');
            flame.style.animationDuration = '';
        });

        // Hapus sparkle elements
        const sparkles = candlePage.querySelectorAll('.candle-sparkle');
        sparkles.forEach(s => s.remove());
    }, 800);
}

function hapusHoldListeners(candlePage) {
    if (holdListenersAttached && holdStartFn && holdStopFn) {
        candlePage.removeEventListener('mousedown', holdStartFn);
        candlePage.removeEventListener('mouseup', holdStopFn);
        candlePage.removeEventListener('mouseleave', holdStopFn);
        candlePage.removeEventListener('touchstart', holdStartFn);
        candlePage.removeEventListener('touchend', holdStopFn);
        candlePage.removeEventListener('touchcancel', holdStopFn);
        holdListenersAttached = false;
    }
}

function buatSparkleBackground(container) {
    const count = window.innerWidth <= 768 ? 14 : 24;
    for (let i = 0; i < count; i++) {
        const sparkle = document.createElement('div');
        sparkle.classList.add('candle-sparkle');
        sparkle.style.left = Math.random() * 100 + '%';
        sparkle.style.top = Math.random() * 100 + '%';
        sparkle.style.animationDelay = (Math.random() * 3) + 's';
        sparkle.style.animationDuration = (1.5 + Math.random() * 2) + 's';
        container.appendChild(sparkle);
    }
}

function mulaiTiupLilin() {
    const btn = document.getElementById('btn-mulai-tiup');
    const tapHint = document.getElementById('tap-hint');
    const candlePage = document.getElementById('candle-page');
    const progressBar = document.getElementById('hold-progress-bar');

    if (!btn || !candlePage) return;

    // Sembunyikan tombol
    btn.classList.add('hidden-btn');

    // Tampilkan progress bar & hint
    if (progressBar) progressBar.classList.add('show-bar');
    if (tapHint) {
        tapHint.textContent = 'Tekan dan tahan layar untuk meniup lilin';
        tapHint.className = 'tap-hint show-hint';
    }

    // Reset hold state
    holdTime = 0;
    holdCurrentStage = 0;

    // Setup hold event listeners
    holdStartFn = function (e) {
        // Jangan proses jika klik tombol kembali
        if (e.target.closest('.btn-back-candle')) return;
        // Jangan proses jika sudah selesai
        if (holdCurrentStage >= 3) return;

        e.preventDefault();
        startHolding();
    };

    holdStopFn = function () {
        if (holdCurrentStage >= 3) return;
        stopHolding();
    };

    candlePage.addEventListener('mousedown', holdStartFn);
    candlePage.addEventListener('mouseup', holdStopFn);
    candlePage.addEventListener('mouseleave', holdStopFn);
    candlePage.addEventListener('touchstart', holdStartFn, { passive: false });
    candlePage.addEventListener('touchend', holdStopFn);
    candlePage.addEventListener('touchcancel', holdStopFn);
    holdListenersAttached = true;
}

function startHolding() {
    const cakeContainer = document.querySelector('.cake-container');
    const tapHint = document.getElementById('tap-hint');

    if (cakeContainer) cakeContainer.classList.add('holding');
    if (tapHint) tapHint.className = 'tap-hint'; // Sembunyikan hint saat menekan

    // Jika belum masuk tahap 1, langsung masuk
    if (holdCurrentStage === 0) {
        holdCurrentStage = 1;
        tampilkanTahap1();
    }

    // Mulai interval untuk menambah holdTime
    if (holdInterval) clearInterval(holdInterval);
    holdInterval = setInterval(() => {
        holdTime += 50;
        updateProgress();
        cekTransisiTahap();
    }, 50);
}

function stopHolding() {
    const cakeContainer = document.querySelector('.cake-container');
    const tapHint = document.getElementById('tap-hint');

    if (cakeContainer) cakeContainer.classList.remove('holding');

    // Stop interval
    if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
    }

    // Tampilkan hint untuk menekan lagi (jika belum selesai)
    if (holdCurrentStage > 0 && holdCurrentStage < 3 && tapHint) {
        tapHint.textContent = '🌬️ Tekan dan tahan terus untuk melanjutkan';
        tapHint.className = 'tap-hint show-hint';
    }
}

function updateProgress() {
    const progressFill = document.getElementById('hold-progress-fill');
    if (!progressFill) return;

    const percent = Math.min((holdTime / STAGE_2_DURATION) * 100, 100);
    progressFill.style.width = percent + '%';
}

function cekTransisiTahap() {
    // Transisi dari tahap 1 ke tahap 2
    if (holdCurrentStage === 1 && holdTime >= STAGE_1_DURATION) {
        holdCurrentStage = 2;
        tampilkanTahap2();
    }

    // Transisi dari tahap 2 ke tahap 3 (selesai)
    if (holdCurrentStage === 2 && holdTime >= STAGE_2_DURATION) {
        holdCurrentStage = 3;
        stopHolding();
        tampilkanTahap3();
    }
}

function tampilkanTahap1() {
    const msg = document.getElementById('candle-message');
    const flames = document.querySelectorAll('.candle-flame');

    if (msg) {
        msg.textContent = 'Lilin mulai ditiup...';
        msg.className = 'candle-message show-msg';
    }

    // Api bergoyang lebih kencang tapi belum mati
    flames.forEach(flame => {
        flame.style.animationDuration = '0.15s';
    });
}

function tampilkanTahap2() {
    const msg = document.getElementById('candle-message');
    const flames = document.querySelectorAll('.candle-flame');

    if (msg) {
        msg.className = 'candle-message'; // fade out dulu
        setTimeout(() => {
            msg.textContent = 'Make a wish, panjatkan doa terbaikmu...';
            msg.className = 'candle-message show-msg';
        }, 400);
    }

    // Api mulai redup
    flames.forEach(flame => {
        flame.classList.add('dimming');
    });
}

function tampilkanTahap3() {
    const msg = document.getElementById('candle-message');
    const tapHint = document.getElementById('tap-hint');
    const flames = document.querySelectorAll('.candle-flame');
    const candlePage = document.getElementById('candle-page');
    const progressBar = document.getElementById('hold-progress-bar');

    // Sembunyikan hint & progress
    if (tapHint) {
        tapHint.textContent = '';
        tapHint.className = 'tap-hint';
    }
    if (progressBar) {
        setTimeout(() => { progressBar.classList.remove('show-bar'); }, 500);
    }

    // Fade out pesan sebelumnya
    if (msg) msg.className = 'candle-message';

    // Matikan api satu per satu
    flames.forEach((flame, index) => {
        setTimeout(() => {
            flame.classList.remove('dimming');
            flame.classList.add('extinguished');
        }, index * 400);
    });

    // Setelah semua api mati -> luncurkan kembang api ringan anti-lag
    setTimeout(() => {
        if (candlePage) candlePage.classList.add('fireworks-active');
        mulaiKembangApiRingan();

        setTimeout(() => {
            if (msg) {
                msg.textContent = 'Semoga semua yang kamu doakan dan harapkan segera terwujud! Amin 🤍';
                msg.className = 'candle-message show-msg final-msg';
            }
        }, 550);
    }, flames.length * 400 + 450);

    // Hapus event listeners karena sudah selesai
    if (candlePage) hapusHoldListeners(candlePage);
}

// ==========================================
// ANIMASI KEMBANG API RINGAN (MOBILE-OPTIMIZED 60FPS, ANTI-LAG)
// Menggunakan 1 Canvas ringan tanpa shadowBlur & tanpa spam DOM
// ==========================================
let fwAnimId = null;
let fwScheduleTimers = [];
let fwTapHandler = null;
let fwResizeHandler = null;

function hentikanKembangApi() {
    if (fwAnimId) {
        cancelAnimationFrame(fwAnimId);
        fwAnimId = null;
    }
    fwScheduleTimers.forEach(t => clearTimeout(t));
    fwScheduleTimers = [];

    const candlePage = document.getElementById('candle-page');
    if (candlePage && fwTapHandler) {
        candlePage.removeEventListener('pointerdown', fwTapHandler);
        fwTapHandler = null;
    }
    if (fwResizeHandler) {
        window.removeEventListener('resize', fwResizeHandler);
        fwResizeHandler = null;
    }

    const canvas = document.getElementById('fireworks-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function mulaiKembangApiRingan() {
    hentikanKembangApi();

    const canvas = document.getElementById('fireworks-canvas');
    const candlePage = document.getElementById('candle-page');
    if (!canvas || !candlePage) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isMobile = window.innerWidth <= 768;
    // Batasi DPR di HP (maks 1.5) agar fill-rate GPU tetap ringan & 60fps mulus
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const MAX_SPARKS = isMobile ? 115 : 210;

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    function resizeCanvas() {
        viewW = window.innerWidth;
        viewH = window.innerHeight;
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    fwResizeHandler = resizeCanvas;
    window.addEventListener('resize', fwResizeHandler);

    // Palet warna mewah yang kontras di latar pastel senja (Strawberry Ruby, Champagne Gold, Amethyst, Rose)
    const palettes = [
        ['#ff1744', '#ff6090', '#ffd54f', '#fff3e0'], // Ruby Strawberry & Champagne Gold
        ['#ffb300', '#ffd740', '#ff6d00', '#fff8e1'], // 24K Royal Gold
        ['#d500f9', '#ff4081', '#ff80ab', '#ffe57f'], // Amethyst & Rose Pink
        ['#00b0ff', '#ff4081', '#ffd740', '#ffffff']  // Sky Sapphire & Strawberry Gold
    ];

    const rockets = [];
    const sparks = [];
    let lastTime = performance.now();
    let sequenceDone = false;

    function spawnBurst(x, y, styleType) {
        const palette = palettes[Math.floor(Math.random() * palettes.length)];
        const baseCount = isMobile ? 28 : 44;

        if (styleType === 'heart') {
            // Ledakan bentuk Hati Romantis
            const heartPoints = isMobile ? 26 : 38;
            const scale = isMobile ? 0.16 : 0.21;
            for (let i = 0; i < heartPoints; i++) {
                if (sparks.length >= MAX_SPARKS) break;
                const t = (Math.PI * 2 * i) / heartPoints;
                const hx = 16 * Math.pow(Math.sin(t), 3);
                const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                const jitter = 0.92 + Math.random() * 0.16;
                sparks.push({
                    x,
                    y,
                    px: x,
                    py: y,
                    vx: hx * scale * jitter,
                    vy: hy * scale * jitter,
                    gravity: 0.032,
                    drag: 0.968,
                    alpha: 1,
                    decay: 0.013 + Math.random() * 0.005,
                    radius: isMobile ? 2.2 : 2.5,
                    color: i % 3 === 0 ? '#ffd54f' : '#ff1744',
                    twinkle: i % 2 === 0
                });
            }
            return;
        }

        // Chrysanthemum / Double-Ring Starburst
        for (let i = 0; i < baseCount; i++) {
            if (sparks.length >= MAX_SPARKS) break;
            const isInnerRing = styleType === 'double' && i % 3 === 0;
            const angle = (Math.PI * 2 * i) / baseCount + (Math.random() - 0.5) * 0.14;
            const speed = isInnerRing
                ? (1.4 + Math.random() * 1.1)
                : (2.6 + Math.random() * 2.2);
            sparks.push({
                x,
                y,
                px: x,
                py: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0.048,
                drag: 0.965,
                alpha: 1,
                decay: 0.013 + Math.random() * 0.007,
                radius: isInnerRing ? 1.8 : (2.0 + Math.random() * 0.9),
                color: palette[i % palette.length],
                twinkle: i % 4 === 0
            });
        }
    }

    function launchRocket(normX, normTargetY, styleType) {
        const startX = viewW * normX;
        const startY = viewH + 10;
        const targetX = startX + (Math.random() - 0.5) * 36;
        const targetY = viewH * normTargetY;
        const frames = isMobile ? 30 : 34;

        rockets.push({
            x: startX,
            y: startY,
            px: startX,
            py: startY,
            vx: (targetX - startX) / frames,
            vy: (targetY - startY) / frames,
            targetY,
            styleType: styleType || 'normal',
            color: '#ffd54f'
        });

        ensureLoopRunning();
    }

    function renderFrame(now) {
        const dt = Math.min((now - lastTime) / 16.667, 2);
        lastTime = now;

        ctx.clearRect(0, 0, viewW, viewH);

        // 1. Update & gambar roket peluncur
        for (let i = rockets.length - 1; i >= 0; i--) {
            const r = rockets[i];
            r.px = r.x;
            r.py = r.y;
            r.x += r.vx * dt;
            r.y += r.vy * dt;

            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(r.px, r.py);
            ctx.lineTo(r.x, r.y);
            ctx.stroke();

            ctx.fillStyle = '#fff8e1';
            ctx.beginPath();
            ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
            ctx.fill();

            if (r.y <= r.targetY) {
                spawnBurst(r.x, r.y, r.styleType);
                // O(1) swap-remove
                rockets[i] = rockets[rockets.length - 1];
                rockets.pop();
            }
        }

        // 2. Update & gambar partikel kembang api (tanpa shadowBlur agar 60fps ringan di HP)
        ctx.lineCap = 'round';
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.px = s.x;
            s.py = s.y;

            const dragFactor = Math.pow(s.drag, dt);
            s.vx *= dragFactor;
            s.vy = s.vy * dragFactor + s.gravity * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.alpha -= s.decay * dt;

            if (s.alpha <= 0.02) {
                sparks[i] = sparks[sparks.length - 1];
                sparks.pop();
                continue;
            }

            const flicker = s.twinkle && s.alpha < 0.55
                ? (0.55 + 0.45 * Math.sin(now * 0.035 + i))
                : 1;
            const a = Math.max(0, Math.min(1, s.alpha * flicker));

            // Ekor jejak cahaya
            ctx.globalAlpha = a * 0.55;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = s.radius * 0.95;
            ctx.beginPath();
            ctx.moveTo(s.px, s.py);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();

            // Halo lembut (pengganti shadowBlur yang sangat ringan di GPU mobile)
            ctx.globalAlpha = a * 0.26;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius * 2.1, 0, Math.PI * 2);
            ctx.fill();

            // Inti bercahaya
            ctx.globalAlpha = a;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalAlpha = 1;

        // Hentikan loop otomatis saat semua partikel habis agar baterai & CPU kembali 0%
        if (rockets.length === 0 && sparks.length === 0 && sequenceDone) {
            fwAnimId = null;
            return;
        }

        fwAnimId = requestAnimationFrame(renderFrame);
    }

    function ensureLoopRunning() {
        if (!fwAnimId) {
            lastTime = performance.now();
            fwAnimId = requestAnimationFrame(renderFrame);
        }
    }

    // Koreografi peluncuran kembang api (terjadwal rapi, meriah tapi hemat partikel)
    const schedule = [
        { delay: 0, x: 0.22, y: 0.24, type: 'double' },
        { delay: 220, x: 0.78, y: 0.25, type: 'double' },
        { delay: 520, x: 0.50, y: 0.19, type: 'heart' },
        { delay: 1450, x: 0.30, y: 0.28, type: 'normal' },
        { delay: 2150, x: 0.72, y: 0.22, type: 'heart' },
        { delay: 3100, x: 0.18, y: 0.30, type: 'double' },
        { delay: 3900, x: 0.82, y: 0.27, type: 'normal' },
        { delay: 4850, x: 0.50, y: 0.20, type: 'heart' },
        { delay: 5900, x: 0.34, y: 0.23, type: 'double' },
        { delay: 6750, x: 0.66, y: 0.23, type: 'double' },
        { delay: 7700, x: 0.50, y: 0.18, type: 'heart' }
    ];

    schedule.forEach((item, idx) => {
        const timer = setTimeout(() => {
            launchRocket(item.x, item.y, item.type);
            if (idx === schedule.length - 1) {
                sequenceDone = true;
            }
        }, item.delay);
        fwScheduleTimers.push(timer);
    });

    // Interaktif tambahan: setelah lilin padam, tap layar meluncurkan 1 kembang api di titik tap
    fwTapHandler = function (e) {
        if (e.target.closest('.btn-back-candle')) return;
        const normX = Math.max(0.12, Math.min(0.88, e.clientX / viewW));
        const normY = Math.max(0.14, Math.min(0.48, e.clientY / viewH));
        launchRocket(normX, normY, Math.random() < 0.4 ? 'heart' : 'double');
    };
    candlePage.addEventListener('pointerdown', fwTapHandler);

    ensureLoopRunning();
}

// ==========================================
// FITUR SURAT ROMANTIS DIPELUK STITCH (USAP KEPALA DULU)
// ==========================================
document.addEventListener('DOMContentLoaded', function () {
    const headZone = document.getElementById('stitch-head-zone');
    const charWrap = document.getElementById('stitch-character-wrap');
    const charInner = document.getElementById('stitch-character-inner');
    const petFx = document.getElementById('stitch-pet-fx');
    const handGuide = document.getElementById('pet-hand-guide');
    const speechBubble = document.getElementById('stitch-speech-bubble');
    const meterFill = document.getElementById('stitch-pet-meter-fill');
    const meterPercent = document.getElementById('stitch-meter-percent');
    const meterLabel = document.getElementById('stitch-meter-label');
    const heldCard = document.getElementById('stitch-held-card');
    const envelope = document.getElementById('stitch-envelope');
    const letterPaper = document.getElementById('stitch-letter-paper');
    const lockNote = document.getElementById('envelope-lock-note');
    const btnFold = document.getElementById('btn-fold-letter');
    const btnReopen = document.getElementById('btn-reopen-letter');

    if (!headZone || !charWrap || !heldCard) return;

    const REQUIRED_RUB_DISTANCE = 850; // ~4-5 usapan kiri-kanan di kepala Stitch
    let rubDistance = 0;
    let isUnlocked = false;
    let currentMilestone = 0;
    let lastPoint = null;
    let lastTouchTime = 0;
    let particleDistanceAcc = 0;
    let resetPoseTimer = null;
    let warnResetTimer = null;

    // Web Audio ringan untuk efek chime lembut saat surat terbuka
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let petAudioCtx = null;

    function playUnlockChime() {
        if (!AudioCtx) return;
        try {
            if (!petAudioCtx) petAudioCtx = new AudioCtx();
            if (petAudioCtx.state === 'suspended') petAudioCtx.resume().catch(() => { });
            const notes = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6
            const now = petAudioCtx.currentTime;
            notes.forEach((freq, idx) => {
                const osc = petAudioCtx.createOscillator();
                const gain = petAudioCtx.createGain();
                osc.type = 'sine';
                const t = now + idx * 0.09;
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.12, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
                osc.connect(gain);
                gain.connect(petAudioCtx.destination);
                osc.start(t);
                osc.stop(t + 0.35);
            });
        } catch (e) { }
    }

    function setBubble(text, extraClass) {
        if (!speechBubble) return;
        speechBubble.textContent = text;
        speechBubble.classList.remove('bubble-pop', 'bubble-warn', 'bubble-unlocked');
        void speechBubble.offsetWidth;
        speechBubble.classList.add('bubble-pop');
        if (extraClass) speechBubble.classList.add(extraClass);
    }

    function spawnHeartAt(clientX, clientY) {
        if (!petFx) return;
        const rect = petFx.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        const icons = ['💗', '💕', '✨', '💙', '🥰'];
        const p = document.createElement('span');
        p.className = 'pet-heart-particle';
        p.textContent = icons[Math.floor(Math.random() * icons.length)];
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.setProperty('--drift-x', ((Math.random() - 0.5) * 44).toFixed(1) + 'px');
        petFx.appendChild(p);
        setTimeout(() => p.remove(), 950);
    }

    function burstUnlockHearts() {
        if (!petFx) return;
        const rect = petFx.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height * 0.45;
        for (let i = 0; i < 12; i++) {
            setTimeout(() => {
                const p = document.createElement('span');
                p.className = 'pet-heart-particle';
                const icons = ['💌', '💗', '💕', '✨', '💙'];
                p.textContent = icons[i % icons.length];
                p.style.left = (cx + (Math.random() - 0.5) * 130) + 'px';
                p.style.top = (cy + (Math.random() - 0.5) * 70) + 'px';
                p.style.setProperty('--drift-x', ((Math.random() - 0.5) * 70).toFixed(1) + 'px');
                petFx.appendChild(p);
                setTimeout(() => p.remove(), 1000);
            }, i * 45);
        }
    }

    function applyPetTilt(clientX) {
        if (!charInner) return;
        const rect = headZone.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const normX = Math.max(-1, Math.min(1, (clientX - centerX) / (rect.width * 0.5)));
        const tiltDeg = (normX * 7.5).toFixed(2) + 'deg';

        charWrap.classList.remove('is-happy-idle');
        charInner.style.setProperty('--pet-tilt', tiltDeg);
        charInner.style.setProperty('--pet-scale-x', '1.035');
        charInner.style.setProperty('--pet-scale-y', '0.965');

        if (resetPoseTimer) clearTimeout(resetPoseTimer);
        resetPoseTimer = setTimeout(() => {
            charInner.style.setProperty('--pet-tilt', '0deg');
            charInner.style.setProperty('--pet-scale-x', '1');
            charInner.style.setProperty('--pet-scale-y', '1');
            if (isUnlocked) {
                charWrap.classList.add('is-happy-idle');
            }
        }, 220);
    }

    function openLetter() {
        heldCard.classList.add('is-opened');
        if (letterPaper) letterPaper.setAttribute('aria-hidden', 'false');
    }

    function unlockLetterNow() {
        if (isUnlocked) {
            openLetter();
            return;
        }
        isUnlocked = true;
        if (handGuide) handGuide.classList.add('hide-guide');
        charWrap.style.setProperty('--blush-opacity', '0.9');
        charWrap.classList.add('is-happy-idle');

        if (meterFill) meterFill.style.width = '100%';
        if (meterPercent) meterPercent.textContent = '100%';
        if (meterLabel) meterLabel.textContent = '💗 Stitch Seneng Banget!';
        if (lockNote) lockNote.textContent = '💝 Stitch udah kasih izin baca suratnya kapan aja';
        if (btnReopen) btnReopen.style.display = 'inline-block';

        setBubble('Yeayy Stitch udah luluh! Ini surat spesial buat kamu~ 💌✨', 'bubble-unlocked');
        if (navigator.vibrate) navigator.vibrate([25, 40, 35]);
        playUnlockChime();
        burstUnlockHearts();

        setTimeout(() => {
            openLetter();
        }, 320);
    }

    function processRubStep(clientX, clientY, bonusDist) {
        if (handGuide && !handGuide.classList.contains('hide-guide')) {
            handGuide.classList.add('hide-guide');
        }

        applyPetTilt(clientX);

        let delta = bonusDist || 0;
        if (lastPoint) {
            const rawDist = Math.hypot(clientX - lastPoint.x, clientY - lastPoint.y);
            if (rawDist >= 1.8) {
                delta += Math.min(rawDist, 38);
            }
        }
        lastPoint = { x: clientX, y: clientY };

        if (delta <= 0) return;

        particleDistanceAcc += delta;
        if (particleDistanceAcc >= 52) {
            particleDistanceAcc = 0;
            spawnHeartAt(clientX, clientY);
        }

        if (isUnlocked) {
            // Kalau surat sedang dilipat, mengusap kepala Stitch juga membukanya kembali
            if (!heldCard.classList.contains('is-opened') && particleDistanceAcc === 0) {
                openLetter();
                setBubble('Hehe diusap lagi~ Nih suratnya aku bukain lagi yaa! 🥰💌', 'bubble-unlocked');
            }
            return;
        }

        rubDistance = Math.min(REQUIRED_RUB_DISTANCE, rubDistance + delta);
        const pct = Math.min(100, Math.round((rubDistance / REQUIRED_RUB_DISTANCE) * 100));

        if (meterFill) meterFill.style.width = pct + '%';
        if (meterPercent) meterPercent.textContent = pct + '%';
        charWrap.style.setProperty('--blush-opacity', (pct / 100 * 0.9).toFixed(2));

        if (pct >= 100) {
            unlockLetterNow();
        } else if (pct >= 75 && currentMilestone < 3) {
            currentMilestone = 3;
            setBubble('Aaa senengnyaa! Dikit lagi suratnya aku kasih nih! 💗🐾');
        } else if (pct >= 45 && currentMilestone < 2) {
            currentMilestone = 2;
            setBubble('Mmm nyaman bangeet, jangan berhenti yaa~ 🥰✨');
        } else if (pct >= 15 && currentMilestone < 1) {
            currentMilestone = 1;
            setBubble('Hehe enak juga diusap... lanjutin dong~ ☺️💙');
        }
    }

    // --- TOUCH EVENTS (HP / Tablet) ---
    headZone.addEventListener('touchstart', function (e) {
        lastTouchTime = Date.now();
        if (e.touches.length > 0) {
            const t = e.touches[0];
            lastPoint = { x: t.clientX, y: t.clientY };
            processRubStep(t.clientX, t.clientY, 18);
            spawnHeartAt(t.clientX, t.clientY);
        }
    }, { passive: true });

    headZone.addEventListener('touchmove', function (e) {
        lastTouchTime = Date.now();
        if (e.touches.length > 0) {
            e.preventDefault(); // cegah halaman ikut tergeser saat mengusap kepala Stitch
            const t = e.touches[0];
            processRubStep(t.clientX, t.clientY, 0);
        }
    }, { passive: false });

    headZone.addEventListener('touchend', function () {
        lastTouchTime = Date.now();
        lastPoint = null;
    });

    headZone.addEventListener('touchcancel', function () {
        lastPoint = null;
    });

    // --- MOUSE EVENTS (Laptop / Desktop) ---
    headZone.addEventListener('mousedown', function (e) {
        if (Date.now() - lastTouchTime < 600) return;
        lastPoint = { x: e.clientX, y: e.clientY };
        processRubStep(e.clientX, e.clientY, 22);
        spawnHeartAt(e.clientX, e.clientY);
    });

    headZone.addEventListener('mousemove', function (e) {
        if (Date.now() - lastTouchTime < 600) return;
        processRubStep(e.clientX, e.clientY, 0);
    });

    headZone.addEventListener('mouseleave', function () {
        lastPoint = null;
    });

    // Keyboard support (Enter / Space)
    headZone.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const rect = headZone.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            processRubStep(cx, cy, 220);
            spawnHeartAt(cx, cy);
        }
    });

    // Klik amplop sebelum dibuka -> Stitch menolak lucu & minta diusap dulu
    if (envelope) {
        envelope.addEventListener('click', function (e) {
            if (e.target.closest('#btn-reopen-letter')) return;
            if (!isUnlocked) {
                charWrap.classList.remove('protective-shake');
                void charWrap.offsetWidth;
                charWrap.classList.add('protective-shake');
                if (handGuide) handGuide.classList.remove('hide-guide');

                setBubble('Eitss belum boleh dibuka! Usap-usap kepala Stitch dulu yaa~ 😤💙', 'bubble-warn');
                if (navigator.vibrate) navigator.vibrate(35);

                if (warnResetTimer) clearTimeout(warnResetTimer);
                warnResetTimer = setTimeout(() => {
                    if (!isUnlocked) {
                        setBubble('Usap-usap kepala Stitch dulu yaa biar suratnya dikasih~ 🤚💙');
                    }
                }, 2600);
            } else {
                openLetter();
            }
        });
    }

    // Tombol lipat kembali ke amplop & buka lagi
    if (btnFold) {
        btnFold.addEventListener('click', function () {
            heldCard.classList.remove('is-opened');
            if (letterPaper) letterPaper.setAttribute('aria-hidden', 'true');
            setBubble('Suratnya aku simpenin dulu yaa, klik amplop atau usap aku kalau mau baca lagi~ 💙💌', 'bubble-unlocked');
        });
    }

    if (btnReopen) {
        btnReopen.addEventListener('click', function (e) {
            e.stopPropagation();
            openLetter();
            setBubble('Ini surat spesialnya buat kamu~ 💌✨', 'bubble-unlocked');
        });
    }
});
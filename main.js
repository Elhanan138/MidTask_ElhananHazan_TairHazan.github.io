let isScormConnected = false;
let form;
let interactionsBatch = [];

document.addEventListener('DOMContentLoaded', () => {
    form = document.getElementById('quiz-form');

    // Init SCORM connection
    if (window.pipwerks && pipwerks.SCORM) {
        isScormConnected = pipwerks.SCORM.init();
        if (isScormConnected) {
            fetchLearnerData();
        }
    }

    // Search Logic
    const searchBtn = document.getElementById('searchBtn');
    const searchInput = document.getElementById('searchInput');

    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', filterContent);
        searchInput.addEventListener('input', filterContent);
    }

    // Finalize Button Logic
    const btnFinalize = document.getElementById('btn-finalize');
    if (btnFinalize) {
        btnFinalize.addEventListener('click', (e) => {
            e.preventDefault();

            // 1. Validation
            if (!allRequiredAnswered()) return;

            // 2. Disable button
            setFinalizeDisabled(true);

            // 3. Perform Check 
            checkQuiz();

            // 4. Send Interactions
            sendInteractionsBatchToLMS(interactionsBatch);

            // 5. Show General Success Message (Slide 26 syntax)
            const msg = document.getElementById('msg-success');
            if (msg) {
                msg.classList.remove('d-none');
            }

            // 6. Finalize SCORM
            finalizeAndCloseLMSConnection();
        });
    }

    // Form Logic
    if (form) {
        form.addEventListener('reset', handleQuizReset);
    }
});

window.addEventListener('beforeunload', saveAndCloseSession);

/* =========================================
   Search Functionality
   ========================================= */
function filterContent() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    const term = searchInput.value.trim();
    const items = document.querySelectorAll('#techniques .col');

    items.forEach(item => {
        const titleEl = item.querySelector('.card-title');
        const text = titleEl ? titleEl.textContent : '';

        if (term === '' || text.includes(term)) {
            item.classList.remove('d-none');
        } else {
            item.classList.add('d-none');
        }
    });
}

/* =========================================
   Quiz Logic
   ========================================= */
function handleQuizReset(e) {
    const f = e.currentTarget;

    // Hide success message on reset
    const msg = document.getElementById('msg-success');
    if (msg) {
        msg.classList.add('d-none');
    }

    setFinalizeDisabled(false);
}

function checkQuiz() {
    const ANSWERS = {
        q1: 'b'
    };

    interactionsBatch = [];

    // Q1 Data Collection
    (function () {
        const article = document.getElementById('q1-title')?.closest('article');
        if (!article) return;

        const val = form.querySelector('input[name="q1"]:checked')?.value || '';
        const ok = val === ANSWERS.q1;
        const selectedText = getChosenRadioText(article, 'q1');
        
        interactionsBatch.push({
            id: 'Q1_content_curation',
            type: 'choice',
            student_response: selectedText,
            result: ok ? 'correct' : 'wrong',
            correct_responses: ['b']
        });
    })();

    // Q2 Data Collection
    (function () {
        const article = document.getElementById('q2input')?.closest('article');
        if (!article) return;

        const raw = form.q2?.value || '';

        interactionsBatch.push({
            id: 'Q2_tools_applied_count',
            type: 'numeric',
            student_response: String(raw),
            result: 'neutral',
            correct_responses: ['n/a']
        });
    })();

    // Q3 Data Collection
    (function () {
        const article = document.getElementById('q4-title')?.closest('article');
        if (!article) return;

        const raw = (form.q4?.value || '').trim();

        interactionsBatch.push({
            id: 'Q4_open_reflection',
            type: 'fill-in',
            student_response: raw,
            result: 'neutral',
            correct_responses: ['n/a']
        });
    })();

    return interactionsBatch;
}

/* =========================================
   Helpers
   ========================================= */
function allRequiredAnswered() {
    if (form.checkValidity()) return true;
    const firstInvalid = form.querySelector(':invalid');
    if (firstInvalid) firstInvalid.focus({preventScroll: false});
    form.reportValidity();
    return false;
}

function getChosenRadioText(articleEl, name) {
    const input = articleEl.querySelector(`input[name="${name}"]:checked`);
    if (!input) return '';
    const label = articleEl.querySelector(`label[for="${input.id}"]`);
    return label ? label.textContent.trim() : '';
}

function setFinalizeDisabled(isDisabled) {
    const btn = document.getElementById('btn-finalize');
    if (!btn) return;
    btn.disabled = isDisabled;
}

function showModal(id) {
    if (!window.bootstrap) return;
    const el = document.getElementById(id);
    if (!el) return;
    const inst = bootstrap.Modal.getOrCreateInstance(el);
    inst.show();
}

/* =========================================
   SCORM API Functions
   ========================================= */

function saveAndCloseSession() {
    if (isScormConnected) {
        pipwerks.SCORM.save();
        pipwerks.SCORM.quit();
    }
}

function fetchLearnerData() {
    if (isScormConnected) {
        const learnerName = pipwerks.SCORM.get('cmi.core.student_name');
        const nameEl = document.getElementById('learner-name');
        if (nameEl && learnerName) {
            nameEl.textContent = learnerName;
        }
    }
}

function sendInteractionsBatchToLMS(interactions) {
    if (!Array.isArray(interactions) || interactions.length === 0) return;

    if (isScormConnected) {
        const scorm = pipwerks.SCORM;
        let i = parseInt(scorm.get('cmi.interactions._count') || '0', 10);
        if (!Number.isFinite(i)) i = 0;

        interactions.forEach((it) => {
            const base = `cmi.interactions.${i}`;
            scorm.set(`${base}.id`, it.id);
            scorm.set(`${base}.type`, it.type);
            scorm.set(`${base}.student_response`, it.student_response);
            scorm.set(`${base}.result`, it.result);
            scorm.set(`${base}.correct_responses.0.pattern`, it.correct_responses);
            i++;
        });
        scorm.save();
    }
}

function finalizeAndCloseLMSConnection() {
    if (isScormConnected) {

        if (!Array.isArray(interactionsBatch) || interactionsBatch.length === 0) return;
        
        pipwerks.SCORM.set('cmi.core.lesson_status', 'completed');
        pipwerks.SCORM.save();

        pipwerks.SCORM.set('cmi.core.exit', 'logout');
        pipwerks.SCORM.save();

        setTimeout(() => {
            pipwerks.SCORM.quit();
        }, 150);
    }
}
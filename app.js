document.addEventListener('DOMContentLoaded', () => {
  const billingToggle = document.getElementById('billingToggle');
  const monthlyLabel = document.getElementById('monthlyLabel');
  const annualLabel = document.getElementById('annualLabel');
  const audienceButtons = document.querySelectorAll('.seg-btn');
  const pricingGrid = document.getElementById('pricingGrid');
  const proNotice = document.getElementById('proNotice');
  const basicBanner = document.getElementById('basicBanner');
  const diffCheckbox = document.getElementById('diffOnlyCheckbox');
  const faqItems = document.querySelectorAll('.faq-item');

  // Modal elements
  const modal = document.getElementById('checkoutModal');
  const modalClose = document.getElementById('modalClose');
  const modalBadge = document.getElementById('modalBadge');
  const modalTitle = document.getElementById('modalTitle');
  const modalSubtitle = document.getElementById('modalSubtitle');
  const modalPlanName = document.getElementById('modalPlanName');
  const modalPlanPrice = document.getElementById('modalPlanPrice');
  const modalDueToday = document.getElementById('modalDueToday');
  const modalForm = document.getElementById('modalForm');
  const modalSuccess = document.getElementById('modalSuccess');
  const confirmedPlanText = document.getElementById('confirmedPlanText');

  let isAnnual = true;

  const PLAN_PRICING = {
    Basic: { monthly: '$0 / mo', annual: '$0 / mo', annualTotal: '$0/yr' },
    Essential: { monthly: '$14.95 / mo', annual: '$12.95 / mo', annualTotal: '$155.40/yr' },
    Plus: { monthly: '$34.95 / mo', annual: '$29.95 / mo', annualTotal: '$359.40/yr' },
    Premium: { monthly: '$69.95 / mo', annual: '$59.95 / mo', annualTotal: '$719.40/yr' },
    Ultimate: { monthly: '$239.95 / mo', annual: '$199.95 / mo', annualTotal: '$2,399.40/yr' },
    Enterprise: { monthly: 'Custom pricing', annual: 'Custom pricing', annualTotal: 'Custom' }
  };

  function updateBillingUI() {
    billingToggle.classList.toggle('annual', isAnnual);
    billingToggle.setAttribute('aria-checked', String(isAnnual));
    annualLabel.classList.toggle('active', isAnnual);
    monthlyLabel.classList.toggle('active', !isAnnual);

    // Update pricing cards
    document.querySelectorAll('.price-amount[data-monthly]').forEach((el) => {
      el.textContent = isAnnual ? el.dataset.annual : el.dataset.monthly;
    });

    document.querySelectorAll('.billing-subtext[data-monthly-text]').forEach((el) => {
      el.textContent = isAnnual ? el.dataset.annualText : el.dataset.monthlyText;
    });

    // Update comparison table headers
    document.querySelectorAll('.th-price[data-monthly]').forEach((el) => {
      el.textContent = isAnnual ? el.dataset.annual : el.dataset.monthly;
    });
  }

  billingToggle.addEventListener('click', () => {
    isAnnual = !isAnnual;
    updateBillingUI();
  });

  // Audience switcher (Non-professional vs Professional)
  audienceButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetAudience = btn.dataset.audience;
      audienceButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });

      const isPro = targetAudience === 'pro';
      pricingGrid.classList.toggle('pro-mode', isPro);
      proNotice.classList.toggle('hidden', !isPro);
      basicBanner.classList.toggle('hidden', isPro);

      document.querySelectorAll('.plan-card').forEach((card) => {
        const cardAudience = card.dataset.audience;
        const visible = isPro
          ? cardAudience === 'pro' || cardAudience === 'both'
          : cardAudience === 'non-pro' || cardAudience === 'both';
        card.classList.toggle('hidden', !visible);
      });
    });
  });

  // Comparison table: show differences only
  diffCheckbox.addEventListener('change', () => {
    const showDiffOnly = diffCheckbox.checked;
    document.querySelectorAll('#compareBody tr[data-diff="false"]').forEach((row) => {
      row.classList.toggle('hidden', showDiffOnly);
    });
  });

  // FAQ accordion
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-question');
    btn.addEventListener('click', () => {
      const wasOpen = item.classList.contains('open');
      faqItems.forEach((other) => {
        other.classList.remove('open');
        other.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Modal handling
  function openPlanModal(planName, isTrial) {
    document.getElementById('authModal')?.classList.add('hidden');
    const priceInfo = PLAN_PRICING[planName] || PLAN_PRICING.Plus;
    const cycleLabel = isAnnual ? 'Annual' : 'Monthly';
    const priceText = isAnnual
      ? `${priceInfo.annual} (${priceInfo.annualTotal})`
      : priceInfo.monthly;

    modalForm.classList.remove('hidden');
    modalSuccess.classList.add('hidden');
    modalForm.reset();

    if (planName === 'Enterprise') {
      modalBadge.textContent = 'ENTERPRISE SALES';
      modalTitle.textContent = 'Request Enterprise quote';
      modalSubtitle.textContent = 'Tailored multi-seat licensing & SLA';
      modalPlanName.textContent = 'Enterprise (100+ seats)';
      modalPlanPrice.textContent = 'Custom';
      modalDueToday.textContent = '$0.00';
    } else if (planName === 'Basic') {
      modalBadge.textContent = 'FREE FOREVER';
      modalTitle.textContent = 'Create your free account';
      modalSubtitle.textContent = 'No credit card required';
      modalPlanName.textContent = 'Basic (Free)';
      modalPlanPrice.textContent = '$0.00 / mo';
      modalDueToday.textContent = '$0.00';
    } else {
      modalBadge.textContent = isTrial ? '30-DAY FREE TRIAL' : 'INSTANT SUBSCRIPTION';
      modalTitle.textContent = isTrial ? `Try ${planName} free for 30 days` : `Subscribe to ${planName}`;
      modalSubtitle.textContent = isTrial
        ? `${cycleLabel} billing • Cancel anytime before trial ends`
        : `${cycleLabel} billing • Instant access to all ${planName} features`;
      modalPlanName.textContent = `${planName} (${cycleLabel})`;
      modalPlanPrice.textContent = priceText;
      modalDueToday.textContent = isTrial
        ? '$0.00'
        : isAnnual
        ? priceInfo.annualTotal
        : priceInfo.monthly;
    }

    confirmedPlanText.textContent = `${planName} (${cycleLabel})`;
    modal.classList.remove('hidden');
  }

  document.querySelectorAll('[data-plan]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const plan = trigger.dataset.plan;
      const isTrial = trigger.dataset.trial === 'true';
      openPlanModal(plan, isTrial);
    });
  });

  function closeModal() {
    modal.classList.add('hidden');
  }

  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeModal();
    }
  });

  modalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    modalForm.classList.add('hidden');
    modalSuccess.classList.remove('hidden');
  });

  // Search pill shortcut hint
  document.getElementById('searchTrigger')?.addEventListener('click', () => {
    document.getElementById('compare')?.scrollIntoView({ behavior: 'smooth' });
  });

  updateBillingUI();
});

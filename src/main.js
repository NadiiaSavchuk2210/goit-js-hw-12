import refs from './js/refs.js';
import { pagination, updatePagination } from './js/pagination.js';
import {
  getDataFromLS,
  setDataToLs,
  removeDataFromLS,
  LS_KEYS,
} from './js/local-storage-api.js';
import { getImagesByQuery } from './js/pixabay-api';
import {
  clearGallery,
  createGallery,
  showLoader,
  hideLoader,
  showLoadMoreButton,
  hideLoadMoreButton,
  moveDownLoader,
  moveUpLoader,
} from './js/render-functions.js';
import errorToastIcon from './img/icons/toast-error-icon.svg';
import successToastIcon from './img/icons/toast-success-icon.svg';
import toastIcon from './img/icons/toast-info-icon.svg';

import iziToast from 'izitoast';
import 'izitoast/dist/css/iziToast.min.css';
import debounce from 'debounce';

//! Init ======================================================
const initialFormData = { 'search-text': '' };
let formData = { ...initialFormData };
let searchQuery = '';

const TOAST_MESSAGES = {
  NO_IMAGES:
    'Sorry, there are no images matching your search query. Please try again!',
  END_OF_RESULTS: "We're sorry, but you've reached the end of search results.",
  DEFAULT_ERROR: 'Something went wrong',
  LOAD_MORE_ERROR: 'Failed to fetch images. Please try again later.',
  LS_ERROR: 'Cannot access saved form data. Local storage might be blocked.',
};
const SCROLL_MULTIPLIER = 2;

initFormState();

// Event listeners ==================================================
refs.galleryFormEl.addEventListener('input', debounce(handleFormElInput, 200));
refs.galleryFormEl.addEventListener('submit', handleFormElSubmit);
refs.loadMoreBtnEl.addEventListener('click', handleLoadMoreBtnClick);

//! Form input ======================================================
function handleFormElInput(e) {
  const { name, value } = e.target;
  if (name in formData) {
    formData[name] = value;
    setDataToLs(LS_KEYS.form, formData);
  }
  updateSubmitState();
}

//! Form submit ======================================================
function handleFormElSubmit(e) {
  e.preventDefault();

  hideLoadMoreButton();
  const trimmedFormData = trimFormData(formData);

  if (!isFormValid(trimmedFormData)) {
    updateSubmitState();
    return;
  }
  formData = trimmedFormData;
  setDataToLs(LS_KEYS.form, formData);

  searchQuery = formData['search-text'];
  updatePagination({ reset: true });
  searchAndRenderGallery(searchQuery);

  resetForm();
}

//! Load More click ======================================================
async function handleLoadMoreBtnClick() {
  updatePagination({ page: pagination.page + 1 });
  refs.loadMoreBtnEl.disabled = true;

  hideLoadMoreButton();
  moveDownLoader();
  showLoader();

  try {
    const images = await getImagesByQuery(searchQuery, pagination.page);
    renderImages(images);
    updateGalleryAfterLoad(images);
  } catch (error) {
    handleError({
      message: TOAST_MESSAGES.LOAD_MORE_ERROR,
      original: error,
      type: 'info',
    });
  } finally {
    hideLoader();
    refs.loadMoreBtnEl.disabled = false;
  }
}

//! Gallery render ======================================================
async function searchAndRenderGallery(searchText) {
  clearGallery();
  hideLoadMoreButton();
  moveUpLoader();
  showLoader();

  try {
    const images = await getImagesByQuery(searchText, pagination.page);
    const isEmptyHits = !hasImages(images);

    if (isEmptyHits) {
      showToast({ text: TOAST_MESSAGES.NO_IMAGES, type: 'error' });
      return;
    }

    updatePagination({ totalHits: images.totalHits });
    renderImages(images);
  } catch (error) {
    handleError({
      message: TOAST_MESSAGES.LOAD_MORE_ERROR,
      original: error,
      type: 'error',
    });
  } finally {
    hideLoader();
  }
}

function renderImages(images) {
  if (!hasImages(images) && pagination.page === 1) {
    showToast({ text: TOAST_MESSAGES.NO_IMAGES, type: 'error' });
    hideLoadMoreButton();
    return;
  }

  createGallery(images.hits);
  checkEndOfCollection();
  hideLoader();
}

//! Gallery helpers ======================================================
function updateGalleryAfterLoad(images) {
  if (!hasImages(images)) return;
  smoothScrollAfterLoad();
}

function checkEndOfCollection() {
  const noMore = pagination.page >= pagination.totalPages;

  if (noMore) {
    showToast({ text: TOAST_MESSAGES.END_OF_RESULTS, type: 'info' });
    hideLoadMoreButton();
    return;
  }
  showLoadMoreButton();
}

function hasImages(images) {
  return Array.isArray(images?.hits) && images.hits.length > 0;
}

//! Gallery scroll ======================================================
function smoothScrollAfterLoad() {
  const gallery = refs.galleryEl;
  if (!gallery?.children.length) return;

  const lastIndex = Math.max(gallery.children.length - pagination.limit - 1, 0);
  const lastCard = gallery.children[lastIndex];

  const firstNewCard =
    lastCard?.nextElementSibling || gallery.firstElementChild;
  if (!firstNewCard) return;

  const { height: cardHeight } = firstNewCard.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(gallery).gap) || 0;
  const scrollDistance = Math.min(
    (cardHeight + gap) * SCROLL_MULTIPLIER,
    document.documentElement.scrollHeight - window.scrollY - window.innerHeight
  );

  window.scrollBy({ top: scrollDistance, behavior: 'smooth' });
}

//! Form helpers ======================================================
function initFormState() {
  try {
    const savedFormData = getDataFromLS(LS_KEYS.form);
    if (savedFormData && typeof savedFormData === 'object') {
      Object.keys(formData).forEach(key => {
        formData[key] = savedFormData[key] || '';
      });

      const searchTextInputEl = refs.galleryFormEl.elements['search-text'];

      if (searchTextInputEl) {
        searchTextInputEl.value = formData['search-text'];
        updateSubmitState();
      }
    }
  } catch (error) {
    console.warn(TOAST_MESSAGES.LOAD_MORE_ERROR, error);
    showToast({ text: TOAST_MESSAGES.LS_ERROR, type: 'error' });
  }
}

function isFormValid(data = formData) {
  const searchText = data['search-text']?.trim() ?? '';
  return searchText.length > 0;
}

function trimFormData(formDataObj) {
  return Object.fromEntries(
    Object.entries(formDataObj).map(([key, value]) => [key, value.trim()])
  );
}

function resetForm() {
  refs.galleryFormEl.reset();
  formData = { ...initialFormData };
  removeDataFromLS(LS_KEYS.form);
  updateSubmitState();
}

function updateSubmitState() {
  refs.submitBtnEl.disabled = !isFormValid();
}

//! Notifications ======================================================
function showToast({ text, type = 'info' }) {
  const allowedTypes = ['error', 'info', 'success', 'warning', 'safe'];
  const safeType = allowedTypes.includes(type) ? type : 'info';

  let icon;
  switch (safeType) {
    case 'error':
      icon = errorToastIcon;
      break;
    case 'success':
      icon = successToastIcon;
      break;
    default:
      icon = toastIcon;
  }

  iziToast.show({
    icon,
    message: text,
    titleColor: '#fff',
    position: 'topRight',
    class: `custom-${safeType}-toast`,
    timeout: 3000,
  });
}

function handleError({ message, original, type = 'error' }) {
  console.error(original || message);
  showToast({ text: message || TOAST_MESSAGES.DEFAULT_ERROR, type });
}

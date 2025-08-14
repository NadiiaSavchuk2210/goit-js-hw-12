import axios from 'axios';
const BASE_URL = 'https://pixabay.com/api/';
const API_KEY = '51672284-48fde91a1596d0a82418a0c9e';

export const getImagesByQuery = async (query, page) => {
  const isEmptyQuery = query.trim().length === 0;

  if (isEmptyQuery || page < 1) {
    console.error('Invalid parameters');
    throw new Error('Invalid parameters');
  }

  const response = await axios.get(BASE_URL, {
    params: {
      key: API_KEY,
      q: query,
      per_page: 15,
      page,
      image_type: 'photo',
      orientation: 'horizontal',
      safesearch: true,
    },
  });

  return response.data;
};

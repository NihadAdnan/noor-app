import type { CityLocation } from '../types';

/*
 * The 64 districts of Bangladesh. [name, name in Bangla, latitude and longitude of the main town, then three longitudes:
 * the eastern edge, and the western edge at dawn and at sunset]
 *
 * One timetable for a whole district must be right at both ends of it. The rule is the Islamic Foundation's own, printed
 * on its Sahri and Iftar timetable for 1448 (2027), corrected on 17 December 2026 (islamicfoundation.gov.bd):
 *   - the end of Sahri is dawn at the eastern edge, without the seconds
 *   - Fajr is dawn at the western edge, and Iftar sunset at the western edge, both up to the next full minute
 * The edges were worked out from the 30 days of each district's official table. With them Noor gives the same minute as
 * the table 5616 times out of 5760. The other times it is one minute to the safe side: never an earlier Fajr or Iftar,
 * and never a later end of Sahri. Check it with: npm run check-times
 */
const DISTRICTS: Array<[string, string, number, number, number, number, number]> = [
  ['Dhaka', 'ঢাকা', 23.8103, 90.4125, 90.512, 89.989, 90.067],
  ['Chattogram', 'চট্টগ্রাম', 22.3569, 91.7832, 92.263, 91.425, 91.489],
  ['Sylhet', 'সিলেট', 24.8949, 91.8687, 92.499, 91.643, 91.651],
  ['Rajshahi', 'রাজশাহী', 24.3745, 88.6042, 88.957, 88.286, 88.379],
  ['Khulna', 'খুলনা', 22.8456, 89.5403, 89.752, 89.248, 89.281],
  ['Barishal', 'বরিশাল', 22.701, 90.3535, 90.731, 90.013, 90.097],
  ['Rangpur', 'রংপুর', 25.7439, 89.2752, 89.541, 88.931, 88.971],
  ['Mymensingh', 'ময়মনসিংহ', 24.7471, 90.4203, 90.819, 90.076, 90.127],
  ['Bagerhat', 'বাগেরহাট', 22.6516, 89.7859, 89.975, 89.531, 89.556],
  ['Bandarban', 'বান্দরবান', 22.1953, 92.2184, 92.815, 92.061, 92.019],
  ['Barguna', 'বরগুনা', 22.1591, 90.1262, 90.368, 89.897, 89.924],
  ['Bhola', 'ভোলা', 22.6859, 90.6482, 91.045, 90.54, 90.421],
  ['Bogura', 'বগুড়া', 24.8465, 89.3776, 89.751, 88.958, 88.993],
  ['Brahmanbaria', 'ব্রাহ্মণবাড়িয়া', 23.9571, 91.1119, 91.314, 90.725, 90.719],
  ['Chandpur', 'চাঁদপুর', 23.2333, 90.6713, 91.023, 90.528, 90.531],
  ['Chapai Nawabganj', 'চাঁপাইনবাবগঞ্জ', 24.5965, 88.2775, 88.514, 88.018, 88.076],
  ['Chuadanga', 'চুয়াডাঙ্গা', 23.6402, 88.8418, 89.017, 88.633, 88.659],
  ["Cox's Bazar", 'কক্সবাজার', 21.4272, 92.0058, 92.435, 91.82, 91.917],
  ['Cumilla', 'কুমিল্লা', 23.4607, 91.1809, 91.414, 90.62, 90.705],
  ['Dinajpur', 'দিনাজপুর', 25.6217, 88.6355, 89.326, 88.374, 88.468],
  ['Faridpur', 'ফরিদপুর', 23.6071, 89.8429, 90.233, 89.489, 89.517],
  ['Feni', 'ফেনী', 23.0159, 91.3976, 91.579, 91.255, 91.269],
  ['Gaibandha', 'গাইবান্ধা', 25.3288, 89.5281, 89.758, 89.189, 89.2],
  ['Gazipur', 'গাজীপুর', 23.9999, 90.4203, 90.686, 90.153, 90.201],
  ['Gopalganj', 'গোপালগঞ্জ', 23.0051, 89.8266, 90.138, 89.665, 89.737],
  ['Habiganj', 'হবিগঞ্জ', 24.3745, 91.4155, 91.643, 91.162, 91.182],
  ['Jamalpur', 'জামালপুর', 24.9375, 89.9372, 90.201, 89.617, 89.715],
  ['Jashore', 'যশোর', 23.1664, 89.2081, 89.576, 88.854, 88.856],
  ['Jhalokati', 'ঝালকাঠি', 22.6406, 90.1987, 90.392, 90.037, 90],
  ['Jhenaidah', 'ঝিনাইদহ', 23.5448, 89.1539, 89.362, 88.71, 88.689],
  ['Joypurhat', 'জয়পুরহাট', 25.0968, 89.0227, 89.272, 88.925, 88.974],
  ['Khagrachhari', 'খাগড়াছড়ি', 23.1193, 91.9847, 92.18, 91.742, 91.684],
  ['Kishoreganj', 'কিশোরগঞ্জ', 24.4331, 90.7866, 91.248, 90.57, 90.627],
  ['Kurigram', 'কুড়িগ্রাম', 25.8054, 89.6361, 89.882, 89.462, 89.503],
  ['Kushtia', 'কুষ্টিয়া', 23.9013, 89.1205, 89.377, 88.691, 88.805],
  ['Lakshmipur', 'লক্ষ্মীপুর', 22.9425, 90.8412, 91.031, 90.66, 90.7],
  ['Lalmonirhat', 'লালমনিরহাট', 25.9923, 89.2847, 89.567, 88.867, 88.995],
  ['Madaripur', 'মাদারীপুর', 23.1641, 90.1897, 90.355, 89.906, 89.97],
  ['Magura', 'মাগুরা', 23.4873, 89.42, 89.675, 89.255, 89.256],
  ['Manikganj', 'মানিকগঞ্জ', 23.8644, 90.0047, 90.266, 89.686, 89.734],
  ['Meherpur', 'মেহেরপুর', 23.7622, 88.6318, 88.874, 88.563, 88.613],
  ['Moulvibazar', 'মৌলভীবাজার', 24.4829, 91.7774, 92.297, 91.59, 91.629],
  ['Munshiganj', 'মুন্সিগঞ্জ', 23.5422, 90.5305, 90.713, 90.191, 90.189],
  ['Naogaon', 'নওগাঁ', 24.7936, 88.9318, 89.155, 88.388, 88.425],
  ['Narail', 'নড়াইল', 23.1725, 89.5127, 89.826, 89.387, 89.426],
  ['Narayanganj', 'নারায়ণগঞ্জ', 23.6238, 90.5, 90.736, 90.447, 90.455],
  ['Narsingdi', 'নরসিংদী', 23.9322, 90.7151, 90.978, 90.577, 90.597],
  ['Natore', 'নাটোর', 24.4206, 89.0003, 89.342, 88.838, 88.868],
  ['Netrokona', 'নেত্রকোনা', 24.8703, 90.7279, 91.267, 90.469, 90.553],
  ['Nilphamari', 'নীলফামারী', 25.9318, 88.856, 89.201, 88.731, 88.797],
  ['Noakhali', 'নোয়াখালী', 22.8696, 91.0995, 91.465, 90.881, 90.963],
  ['Pabna', 'পাবনা', 24.0064, 89.2372, 89.752, 88.989, 89.077],
  ['Panchagarh', 'পঞ্চগড়', 26.3411, 88.5542, 88.787, 88.332, 88.335],
  ['Patuakhali', 'পটুয়াখালী', 22.3596, 90.3299, 90.648, 90.089, 90.006],
  ['Pirojpur', 'পিরোজপুর', 22.5791, 89.9759, 90.2, 89.849, 89.924],
  ['Rajbari', 'রাজবাড়ী', 23.7574, 89.6445, 89.846, 89.314, 89.346],
  ['Rangamati', 'রাঙ্গামাটি', 22.6533, 92.1753, 92.668, 91.922, 91.975],
  ['Satkhira', 'সাতক্ষীরা', 22.7185, 89.0705, 89.43, 88.893, 88.993],
  ['Shariatpur', 'শরীয়তপুর', 23.2423, 90.4348, 90.623, 90.201, 90.256],
  ['Sherpur', 'শেরপুর', 25.0205, 90.0153, 90.296, 89.882, 89.931],
  ['Sirajganj', 'সিরাজগঞ্জ', 24.4534, 89.7007, 89.843, 89.257, 89.291],
  ['Sunamganj', 'সুনামগঞ্জ', 25.0658, 91.395, 91.728, 90.935, 90.978],
  ['Tangail', 'টাঙ্গাইল', 24.2513, 89.9167, 90.308, 89.744, 89.815],
  ['Thakurgaon', 'ঠাকুরগাঁও', 26.0337, 88.4617, 88.641, 88.047, 88.094]
];

export const BD_DISTRICTS: CityLocation[] = DISTRICTS.map(([name, , lat, lng, east, dawn, dusk]) => ({
  name, country: 'Bangladesh', lat, lng, timeZone: 'Asia/Dhaka', edges: { east, dawn, dusk }
}));

export const DISTRICTS_BN: Record<string, string> = Object.fromEntries(DISTRICTS.map(([name, bangla]) => [name, bangla]));

/** The eight divisions, to find a district quickly */
export const DIVISIONS: Record<'Dhaka' | 'Chattogram' | 'Rajshahi' | 'Khulna' | 'Barishal' | 'Sylhet' | 'Rangpur' | 'Mymensingh', string[]> = {
  Dhaka: ['Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Manikganj', 'Munshiganj', 'Narayanganj', 'Narsingdi', 'Rajbari', 'Shariatpur', 'Tangail'],
  Chattogram: ['Chattogram', 'Bandarban', 'Brahmanbaria', 'Chandpur', "Cox's Bazar", 'Cumilla', 'Feni', 'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati'],
  Rajshahi: ['Rajshahi', 'Bogura', 'Chapai Nawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Sirajganj'],
  Khulna: ['Khulna', 'Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Kushtia', 'Magura', 'Meherpur', 'Narail', 'Satkhira'],
  Barishal: ['Barishal', 'Barguna', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur'],
  Sylhet: ['Sylhet', 'Habiganj', 'Moulvibazar', 'Sunamganj'],
  Rangpur: ['Rangpur', 'Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Thakurgaon'],
  Mymensingh: ['Mymensingh', 'Jamalpur', 'Netrokona', 'Sherpur']
};

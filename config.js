/* EDIT YOUR WEDDING DETAILS HERE. Keep the quotes and commas. */
window.WEDDING = {
  // Paste the Apps Script Web App URL (ends in /exec). Empty = preview mode, nothing is saved to Sheets.
  apiUrl: "https://script.google.com/macros/s/AKfycbxljB8T7_JnaXOoLhgf6B6EAfiqHdfPQTcUog5Y9JmB6bj9d5L7Q0-dWuvcnQjssU1weg/exec",

  groom: { short: "Alfasha", full: "Tubagus Farrel Al Fasha", parents: "Son of Alm. Tubagus Dendy Satriandi & Mrs. Widi" },
  bride: { short: "Sydney", full: "Davina Sydney Aisha", parents: "Daughter of Mr. Wisnu Pramudya Sumarsono & Mrs. Susan" },

  // +07:00 = WIB. End time is used by Google Calendar.
  start: "2027-01-31T11:00:00+07:00",
  end:   "2027-01-31T13:00:00+07:00",
  dateText: "Sunday, 31 January 2027",
  timeText: "11.00 WIB",

  venue: "Edelweiss Ballroom at The Gaia Hotel",
  address: "Jl. Dr. Setiabudi No. 430, Bandung 40143",
  mapsQuery: "The Gaia Hotel Bandung",

  calendarTitle: "The Wedding of Sydney & Alfasha",
  calendarDescription: "With joy, we invite you to celebrate the wedding of Davina Sydney Aisha and Tubagus Farrel Al Fasha.",

  bank: { name: "BCA", number: "2330526346", holder: "Davina Sydney Aisha" },

  // Put files in the assets folder using these names.
  media: {
    cover: "assets/cover.jpg",
    coverWide: "assets/cover-wide.jpg",
    hero: "assets/hero.jpg",
    heroWide: "assets/hero-wide.jpg",
    groom: "assets/groom.jpg",
    bride: "assets/bride.jpg",
    venue: "assets/venue.jpg",
    rsvp: "assets/rsvp.jpg",
    closing: "assets/closing.jpg",
    video: "assets/prewedding.mp4",
    music: "assets/music.mp3",
    gallery: ["assets/gallery-1.jpg", "assets/gallery-2.jpg", "assets/gallery-3.jpg", "assets/gallery-4.jpg", "assets/gallery-5.jpg", "assets/gallery-6.jpg", "assets/gallery-7.jpeg", "assets/gallery-8.jpeg", "assets/gallery-9.jpeg", "assets/gallery-10.jpeg", "assets/gallery-11.jpeg", "assets/gallery-12.jpeg", "assets/gallery-13.jpeg", "assets/gallery-14.jpeg", "assets/gallery-15.jpeg", "assets/gallery-16.jpeg", "assets/gallery-17.jpeg"]
  },

  // Used in preview mode only. Once connected, edit gifts in the "Gifts" tab of your Google Sheet.
  gifts: [
    { id: "bedcover", name: "Bed Cover Set", max: 4, image: "" },
    { id: "pillow", name: "Pillow Set", max: 2, image: "" },
    { id: "lamp", name: "Standing Lamp", max: 2, image: "" },
    { id: "kettle", name: "Electric Kettle", max: 1, image: "" },
    { id: "coffee", name: "Coffee Maker", max: 1, image: "" },
    { id: "vacuum", name: "Vacuum Cleaner", max: 1, image: "" },
    { id: "airfryer", name: "Air Fryer", max: 1, image: "" },
    { id: "diffuser", name: "Diffuser", max: 1, image: "" },
    { id: "purifier", name: "Air Purifier", max: 1, image: "" }
  ]
};

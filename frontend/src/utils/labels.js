export const categoryLabels = {
  mall: 'Commercial Hub',
  office: 'Business District',
  college: 'Educational Zone',
  hospital: 'Healthcare',
  metro: 'Transit Hub',
  residential: 'Residential Area',
  market: 'Market Area',
  park: 'Recreational Area',
  intersection: 'Landmark / Transit Point'
};

export const formatCategory = (type) => categoryLabels[type] || type;

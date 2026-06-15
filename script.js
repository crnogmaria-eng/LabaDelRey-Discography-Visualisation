const color = d3.scaleOrdinal()
  .range(["#1e1d1a", "#6f4d46", "#8a6f52", "#3f4a40", "#7d2e2e", "#4b4b4b", "#b8a184"]);

const tooltip = d3.select("body").append("div").attr("class", "tooltip");

let allData = [];
let currentData = [];
let animation = null;

d3.csv("data/lana_final.csv").then(data => {
  data.forEach(d => {
    d.song_page_views = +d.song_page_views;
    d.year = +d.year;
    d.lyrics_word_count = +d.lyrics_word_count;
    d.song_title = d.song_title || "Unknown";
    d.album_title = d.album_title || "Unknown";
    d.song_lyrics = d.song_lyrics || "";
  });

  allData = data;
  currentData = allData;

  fillAlbums();
  updateAll();

  d3.select("#album-select").on("change", function () {
    currentData = this.value === "all"
      ? allData
      : allData.filter(d => d.album_title === this.value);

    updateAll();
  });

  d3.select("#sort-select").on("change", () => drawBar(currentData));

  d3.select("#play-btn").on("click", playAnimation);
  d3.select("#stop-btn").on("click", stopAnimation);
});

function fillAlbums() {
  const albums = [...new Set(allData.map(d => d.album_title))].sort();

  d3.select("#album-select")
    .selectAll(".album-option")
    .data(albums)
    .enter()
    .append("option")
    .attr("class", "album-option")
    .attr("value", d => d)
    .text(d => d);
}

function updateAll() {
  drawBar(currentData);
  drawTimeline(currentData);
  drawAlbumChart(allData);
  drawLyrics(currentData);
}

function drawBar(data) {
  const svg = d3.select("#bar-chart");
  const width = 1000, height = 520;
  const margin = { top: 30, right: 40, bottom: 150, left: 90 };

  svg.selectAll("*").remove();

  const sortBy = d3.select("#sort-select").property("value");
  let sorted = [...data];

  if (sortBy === "views") sorted.sort((a, b) => b.song_page_views - a.song_page_views);
  if (sortBy === "year") sorted.sort((a, b) => a.year - b.year);
  if (sortBy === "words") sorted.sort((a, b) => b.lyrics_word_count - a.lyrics_word_count);

  sorted = sorted.slice(0, 25);

  const x = d3.scaleBand()
    .domain(sorted.map(d => d.song_title))
    .range([margin.left, width - margin.right])
    .padding(0.25);

  const y = d3.scaleLinear()
    .domain([0, d3.max(sorted, d => d.song_page_views) || 1])
    .nice()
    .range([height - margin.bottom, margin.top]);

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x))
    .selectAll("text")
    .attr("transform", "rotate(-45)")
    .style("text-anchor", "end")
    .style("font-size", "11px");

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(6));

  svg.selectAll(".bar")
    .data(sorted, d => d.song_title)
    .join(
      enter => enter.append("rect")
        .attr("class", "bar")
        .attr("x", d => x(d.song_title))
        .attr("y", y(0))
        .attr("width", x.bandwidth())
        .attr("height", 0)
        .attr("fill", d => color(d.album_title))
        .call(enter => enter.transition().duration(800)
          .attr("y", d => y(d.song_page_views))
          .attr("height", d => y(0) - y(d.song_page_views))
        ),
      update => update.transition().duration(800)
        .attr("x", d => x(d.song_title))
        .attr("y", d => y(d.song_page_views))
        .attr("height", d => y(0) - y(d.song_page_views)),
      exit => exit.transition().duration(400).attr("height", 0).remove()
    );

  svg.selectAll(".bar")
    .on("mouseover", function(event, d) {
      tooltip.style("opacity", 1)
        .html(`<strong>${d.song_title}</strong><br>${d.album_title}<br>Views: ${d.song_page_views}<br>Words: ${d.lyrics_word_count}`)
        .style("left", event.pageX + 12 + "px")
        .style("top", event.pageY - 20 + "px");
    })
    .on("mouseout", () => tooltip.style("opacity", 0));
}

function drawTimeline(data) {
  const svg = d3.select("#timeline-chart");
  const width = 1000, height = 320;
  const margin = { top: 40, right: 40, bottom: 60, left: 90 };

  svg.selectAll("*").remove();

  const x = d3.scaleLinear()
    .domain(d3.extent(allData, d => d.year))
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain([0, d3.max(allData, d => d.song_page_views)])
    .nice()
    .range([height - margin.bottom, margin.top]);

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickFormat(d3.format("d")));

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5));

  svg.selectAll("circle")
    .data(data, d => d.song_title)
    .join(
      enter => enter.append("circle")
        .attr("cx", d => x(d.year))
        .attr("cy", d => y(d.song_page_views))
        .attr("r", 0)
        .attr("fill", d => color(d.album_title))
        .attr("opacity", 0.75)
        .call(enter => enter.transition().duration(700).attr("r", 7)),
      update => update.transition().duration(700)
        .attr("cx", d => x(d.year))
        .attr("cy", d => y(d.song_page_views)),
      exit => exit.transition().duration(400).attr("r", 0).remove()
    );
}

function drawAlbumChart(data) {
  const svg = d3.select("#album-chart");
  const width = 1000, height = 520;
  const radius = Math.min(width, height) / 2 - 70;

  svg.selectAll("*").remove();

  const g = svg.append("g")
    .attr("transform", `translate(${width / 2},${height / 2})`);

  const albumData = d3.rollups(data, v => v.length, d => d.album_title)
    .map(([album, count]) => ({ album, count }))
    .sort((a, b) => b.count - a.count);

  const pie = d3.pie()
    .value(d => d.count)
    .sort(null);

  const arc = d3.arc()
    .innerRadius(radius * 0.55)
    .outerRadius(radius);

  const labelArc = d3.arc()
    .innerRadius(radius + 25)
    .outerRadius(radius + 25);

  const arcs = pie(albumData);

  g.selectAll("path")
    .data(arcs)
    .join("path")
    .attr("d", arc)
    .attr("fill", d => color(d.data.album))
    .attr("stroke", "#f0e5d4")
    .attr("stroke-width", 2)
    .style("cursor", "pointer")
    .on("click", (event, d) => {
      currentData = allData.filter(song => song.album_title === d.data.album);
      d3.select("#album-select").property("value", d.data.album);
      updateAll();
    })
    .on("mouseover", function(event, d) {
      d3.select(this).transition().duration(150).attr("transform", "scale(1.04)");

      tooltip.style("opacity", 1)
        .html(`<strong>${d.data.album}</strong><br>Songs: ${d.data.count}<br>Click to filter`)
        .style("left", event.pageX + 12 + "px")
        .style("top", event.pageY - 20 + "px");
    })
    .on("mouseout", function() {
      d3.select(this).transition().duration(150).attr("transform", "scale(1)");
      tooltip.style("opacity", 0);
    });

  g.append("text")
    .attr("text-anchor", "middle")
    .attr("y", -5)
    .style("font-family", "Playfair Display")
    .style("font-size", "28px")
    .text("Albums");

  g.append("text")
    .attr("text-anchor", "middle")
    .attr("y", 22)
    .style("font-size", "13px")
    .text("click to filter");

  g.selectAll(".donut-label")
    .data(arcs.filter(d => d.data.count >= 3))
    .enter()
    .append("text")
    .attr("class", "donut-label")
    .attr("transform", d => `translate(${labelArc.centroid(d)})`)
    .attr("text-anchor", "middle")
    .style("font-size", "10px")
    .text(d => d.data.album.slice(0, 18));
}

function drawLyrics(data) {
  const svg = d3.select("#lyrics-chart");
  const width = 1000, height = 680;

  svg.selectAll("*").remove();

  const stopWords = new Set([
    "the","and","you","that","for","with","this","was","are","but","not","have",
    "your","all","can","just","like","dont","know","yeah","oh",
    "im","ill","ive","youre","they","them","what","when","where","there","here",
    "from","into","out","about","under","again","would","could","should",
    "wanna","gonna","cause","come","back","fuck","fucking","fucked","fucker","motherfucker","motherfuckers","shit","bullshit","bitch","bitches","ass","damn","bastard"
  ]);

  const words = data.map(d => d.song_lyrics).join(" ")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 3 && !stopWords.has(w));

  const counts = d3.rollups(words, v => v.length, d => d)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 45);

  if (!counts.length) {
    svg.append("text")
      .attr("x", 80)
      .attr("y", 90)
      .text("No lyrics available.");
    return;
  }

  const sizeScale = d3.scaleLinear()
    .domain(d3.extent(counts, d => d.count))
    .range([16, 70]);

  counts.forEach((d, i) => {
    const x = 70 + (i % 6) * 150 + (Math.random() * 20 - 10);
    const y = 90 + Math.floor(i / 6) * 72 + (Math.random() * 12 - 6);

    svg.append("text")
      .attr("x", x)
      .attr("y", y)
      .style("font-size", `${sizeScale(d.count)}px`)
      .style("fill", color(i))
      .style("font-family", "Playfair Display")
      .style("opacity", 0)
      .text(d.word)
      .transition()
      .duration(700)
      .style("opacity", 1);
  });
}

function playAnimation() {
  stopAnimation();

  const years = [...new Set(allData.map(d => d.year))].sort((a, b) => a - b);
  let i = 0;

  animation = setInterval(() => {
    const year = years[i];
    d3.select("#year-label").text("Year: " + year);

    const filtered = allData.filter(d => d.year <= year);
    drawTimeline(filtered);

    i++;
    if (i >= years.length) stopAnimation();
  }, 800);
}

function stopAnimation() {
  if (animation) clearInterval(animation);
  animation = null;
}
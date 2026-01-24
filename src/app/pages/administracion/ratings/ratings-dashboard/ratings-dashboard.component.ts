import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RatingsService } from '../ratings.service';

@Component({
  selector: 'app-ratings-dashboard',
  standalone: true,
  imports: [CommonModule, NgApexchartsModule],
  templateUrl: './ratings-dashboard.component.html',
})
export class RatingsDashboardComponent implements OnInit {
  ratings: any[] = [];

  total = 0;
  promedio = 0;
  altas = 0;

  series: any[] = [];
  chart = {
    type: 'line',
    height: 280,
    toolbar: { show: false },
  };
  stroke = { curve: 'smooth' };
  dataLabels = { enabled: false };
  xaxis = { categories: [] as string[] };

  constructor(private readonly service: RatingsService) {}

  ngOnInit(): void {
    this.service.getAll().subscribe(res => {
      this.ratings = res ?? [];
      this.buildMetrics(this.ratings);
      this.buildChart(this.ratings);
    });
  }

  private buildMetrics(data: any[]) {
    this.total = data.length;

    if (!data.length) {
      this.promedio = 0;
      this.altas = 0;
      return;
    }

    const sum = data.reduce(
      (acc, r) => acc + Number(r.calificacion || 0),
      0,
    );

    this.promedio = sum / data.length;
    this.altas = data.filter(r => r.calificacion >= 4).length;
  }

  private buildChart(data: any[]) {
    const grouped: Record<string, number[]> = {};

    data.forEach(r => {
      if (!r.createdAt) return;
      const day = r.createdAt.split('T')[0];
      grouped[day] ??= [];
      grouped[day].push(Number(r.calificacion || 0));
    });

    const dates = Object.keys(grouped).sort();
    const avg = dates.map(d => {
      const values = grouped[d];
      return values.reduce((a, b) => a + b, 0) / values.length;
    });

    this.xaxis.categories = dates;
    this.series = [
      {
        name: 'Promedio',
        data: avg,
      },
    ];
  }
}

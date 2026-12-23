import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { FindCustomerPage } from './find-customer.page';

const routes: Routes = [
  {
    path: '',
    component: FindCustomerPage,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FindCustomerPageRoutingModule {}

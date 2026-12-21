import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';
import { FindCustomerPageRoutingModule } from './find-customer-routing.module';
import { FindCustomerPage } from './find-customer.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, FindCustomerPageRoutingModule],
  declarations: [FindCustomerPage],
})
export class FindCustomerPageModule {}
